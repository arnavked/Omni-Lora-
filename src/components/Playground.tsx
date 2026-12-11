import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  detectIntent,
  PERSONAS,
  PERSONA_ORDER,
  TOKEN_BUDGET,
  type Intent,
  type PersonaId,
} from "../lib/personas";
import {
  ApiError,
  fetchHealth,
  streamChat,
  type ChatTurn,
  type HealthInfo,
  type TokenUsage,
} from "../lib/api";
import { Check, Copy, Refresh, Send, Sparkles, Square, Zap } from "./Icons";

type Role = "user" | "assistant" | "system";
type Phase = "idle" | "connecting" | "streaming";

interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  persona?: PersonaId;
}

interface TurnStats {
  ttftMs: number | null;
  tokens: number | null;
  tps: number | null;
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function toTurns(messages: ChatMessage[]): ChatTurn[] {
  return messages
    .filter(
      (message) =>
        (message.role === "user" || message.role === "assistant") &&
        message.content.trim().length > 0,
    )
    .slice(-14)
    .map((message) => ({
      role: message.role as "user" | "assistant",
      content: message.content,
    }));
}

function renderInline(text: string): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    return <span key={index}>{part}</span>;
  });
}

function TextBlock({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  let list: string[] = [];

  const flushList = () => {
    if (!list.length) return;
    const items = list;
    nodes.push(
      <ul key={`ul-${nodes.length}`}>
        {items.map((item, index) => (
          <li key={index}>{renderInline(item)}</li>
        ))}
      </ul>,
    );
    list = [];
  };

  text.split("\n").forEach((line, index) => {
    if (/^\s*[-*]\s+/.test(line)) {
      list.push(line.replace(/^\s*[-*]\s+/, ""));
      return;
    }
    flushList();
    if (!line.trim()) {
      nodes.push(<div className="rich-gap" key={`gap-${index}`} />);
      return;
    }
    nodes.push(<p key={`p-${index}`}>{renderInline(line)}</p>);
  });
  flushList();

  return <>{nodes}</>;
}

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="code-block">
      <div className="code-block__bar">
        <span>{language || "code"}</span>
        <button type="button" onClick={copy} aria-label="Copy code">
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function RichText({ content }: { content: string }) {
  const segments = content.split("```");
  return (
    <div className="rich">
      {segments.map((segment, index) => {
        if (index % 2 === 1) {
          const trimmed = segment.replace(/^\n/, "");
          const [firstLine, ...rest] = trimmed.split("\n");
          const hasLanguage = /^[a-zA-Z0-9+#-]{1,14}$/.test(firstLine.trim());
          const language = hasLanguage ? firstLine.trim() : "";
          const code = (hasLanguage ? rest.join("\n") : trimmed).replace(/\n$/, "");
          return <CodeBlock key={`code-${index}`} code={code} language={language} />;
        }
        if (!segment.trim()) return null;
        return <TextBlock key={`text-${index}`} text={segment} />;
      })}
    </div>
  );
}

function TypingDots() {
  return (
    <span className="typing" aria-label="Assistant is generating">
      <i />
      <i />
      <i />
    </span>
  );
}

function MessageRow({ message }: { message: ChatMessage }) {
  if (message.role === "system") {
    return (
      <div className="msg-system">
        <Refresh size={12} />
        <span>{message.content}</span>
      </div>
    );
  }

  const persona = message.persona ? PERSONAS[message.persona] : null;
  const isAssistant = message.role === "assistant";

  return (
    <div className={`msg-row ${isAssistant ? "is-assistant" : "is-user"}`}>
      {isAssistant && persona ? (
        <span className="msg-avatar" style={{ background: persona.glow, color: persona.color }}>
          <Sparkles size={15} />
        </span>
      ) : null}
      <div className="msg-content">
        {isAssistant && persona ? (
          <div className="msg-meta">
            <span style={{ color: persona.color }}>{persona.name}</span>
            <span className="msg-meta__tag">{persona.id}</span>
          </div>
        ) : null}
        <div className={`msg-bubble ${isAssistant ? "assistant" : "user"}`}>
          {isAssistant && !message.content ? <TypingDots /> : <RichText content={message.content} />}
        </div>
      </div>
    </div>
  );
}

function PolicyStat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="policy-stat">
      <span className="policy-stat__label">{label}</span>
      <span className="policy-stat__value" style={accent ? { color: accent } : undefined}>
        {value}
      </span>
    </div>
  );
}

export default function Playground() {
  const [persona, setPersona] = useState<PersonaId>("executive_mode");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [lastIntent, setLastIntent] = useState<Intent | null>(null);
  const [stats, setStats] = useState<TurnStats | null>(null);
  const [live, setLive] = useState<HealthInfo | null>(null);
  const [swap, setSwap] = useState<{ name: string; id: number } | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const sequence = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const swapTimer = useRef<number | null>(null);

  const busy = phase !== "idle";
  const setupMissing = live !== null && !live.configured;

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPhase("idle");
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (swapTimer.current !== null) window.clearTimeout(swapTimer.current);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchHealth(controller.signal)
      .then((info) => setLive(info))
      .catch(() => {
        if (!controller.signal.aborted) {
          setLive({ ok: false, configured: false, model: "unknown" });
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }, [messages, phase]);

  const run = useCallback(async (history: ChatTurn[], personaId: PersonaId, intent: Intent) => {
    const controller = new AbortController();
    abortRef.current = controller;

    const assistantId = `a-${(sequence.current += 1)}`;
    setError(null);
    setStats(null);
    setPhase("connecting");
    setMessages((prev) => [
      ...prev,
      { id: assistantId, role: "assistant", content: "", persona: personaId },
    ]);

    const startedAt = performance.now();
    let firstTokenAt: number | null = null;
    let full = "";
    let usage: TokenUsage | null = null;

    try {
      const result = await streamChat({
        persona: personaId,
        intent,
        messages: history,
        signal: controller.signal,
        onDelta: (delta) => {
          if (firstTokenAt === null) {
            firstTokenAt = performance.now();
            setPhase("streaming");
          }
          full += delta;
          setMessages((prev) =>
            prev.map((message) =>
              message.id === assistantId
                ? { ...message, content: message.content + delta }
                : message,
            ),
          );
        },
      });

      usage = result.usage;
      if (result.model) {
        const actualModel = result.model;
        setLive((prev) => (prev ? { ...prev, model: actualModel } : prev));
      }
      if (!full.trim()) {
        throw new ApiError("The model returned an empty response. Try again.", 502);
      }

      const completionTokens =
        usage?.completion_tokens ?? Math.max(1, Math.round(full.length / 4));
      const elapsedMs = (firstTokenAt ?? performance.now()) - startedAt;
      setStats({
        ttftMs: firstTokenAt === null ? null : Math.round(firstTokenAt - startedAt),
        tokens: completionTokens,
        tps:
          elapsedMs > 0
            ? Math.round((completionTokens / elapsedMs) * 1000)
            : null,
      });
    } catch (caught) {
      const aborted = controller.signal.aborted;
      setMessages((prev) =>
        prev.filter((message) => message.id !== assistantId || message.content.trim().length > 0),
      );

      if (!aborted) {
        const message =
          caught instanceof ApiError
            ? caught.message
            : "Something went wrong reaching the server. Check your connection and try again.";
        setError(message);
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setPhase("idle");
      }
    }
  }, []);

  const send = useCallback(
    (raw?: string) => {
      if (busy) {
        stop();
        return;
      }

      const text = (raw ?? input).trim();
      if (!text || setupMissing) return;

      const intent = detectIntent(text);
      const history: ChatTurn[] = [...toTurns(messages), { role: "user", content: text }];

      setLastIntent(intent);
      setInput("");
      setMessages((prev) => [
        ...prev,
        { id: `u-${(sequence.current += 1)}`, role: "user", content: text },
      ]);
      void run(history, persona, intent);
    },
    [busy, input, messages, persona, run, setupMissing, stop],
  );

  const retry = useCallback(() => {
    if (busy) return;
    const history = toTurns(messages);
    if (!history.length || history[history.length - 1].role !== "user") return;
    const last = history[history.length - 1].content;
    void run(history, persona, lastIntent ?? detectIntent(last));
  }, [busy, lastIntent, messages, persona, run]);

  const selectPersona = (next: PersonaId) => {
    if (next === persona) return;
    const wasBusy = busy;
    const hadConversation = messages.length > 0;
    stop();
    setPersona(next);

    if (hadConversation || wasBusy) {
      sequence.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `s-${sequence.current}`,
          role: "system",
          content: `Persona switched to ${PERSONAS[next].name} — the next reply uses the ${PERSONAS[next].name.toLowerCase()} prompt.`,
        },
      ]);
      setSwap({ name: PERSONAS[next].name, id: sequence.current });
      if (swapTimer.current !== null) window.clearTimeout(swapTimer.current);
      swapTimer.current = window.setTimeout(() => setSwap(null), 4200);
    }
  };

  const selectPersonaRef = useRef(selectPersona);
  useEffect(() => {
    selectPersonaRef.current = selectPersona;
  });

  useEffect(() => {
    const handler = (event: Event) => {
      const id = (event as CustomEvent<PersonaId>).detail;
      if (PERSONA_ORDER.includes(id)) selectPersonaRef.current(id);
    };
    window.addEventListener("omni:persona", handler);
    return () => window.removeEventListener("omni:persona", handler);
  }, []);

  const clearChat = () => {
    stop();
    setMessages([]);
    setLastIntent(null);
    setStats(null);
    setError(null);
    setInput("");
    setSwap(null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };

  const active = PERSONAS[persona];
  const budget = lastIntent ? TOKEN_BUDGET[lastIntent] : null;
  const canRetry = !busy && messages.some((message) => message.role === "user");

  const statusLabel =
    phase === "connecting"
      ? "Connecting"
      : phase === "streaming"
        ? "Streaming"
        : error
          ? "Error"
          : setupMissing
            ? "Offline"
            : "Live";

  return (
    <section className="section playground-section" id="playground">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">
            <span className="eyebrow__dot" /> 01 — Live playground
          </span>
          <h2>
            Talk to three people.
            <br />
            <span className="serif">One model underneath.</span>
          </h2>
          <p>
            Switch personas mid-conversation and watch the voice change. Every request is routed,
            budgeted, and streamed live from the API — no keys in the browser.
          </p>
        </div>

        <div className="playground" style={{ "--accent": active.color } as CSSProperties}>
          <div className="chat-card">
            <div className="chat-card__head">
              <div className="chat-id">
                <span
                  className="chat-id__avatar"
                  style={{ color: active.color, background: active.glow }}
                >
                  {active.name.charAt(0)}
                </span>
                <div>
                  <strong>{active.name}</strong>
                  <span className="chat-id__meta">
                    {active.id} ·{" "}
                    <em style={{ color: setupMissing ? "#fbbf24" : active.color }}>
                      {setupMissing ? "key not configured" : live ? "live" : "connecting"}
                    </em>
                  </span>
                </div>
              </div>
              <span
                className={`chat-status ${busy ? "is-busy" : ""} ${
                  error || setupMissing ? "is-warn" : ""
                }`}
              >
                <i /> {statusLabel}
              </span>
            </div>

            <div
              className="chat-scroll"
              ref={scrollRef}
              role="log"
              aria-live="polite"
              aria-relevant="additions text"
            >
              {messages.length === 0 ? (
                <div className="chat-empty">
                  <span
                    className="chat-empty__icon"
                    style={{ color: active.color, background: active.glow }}
                  >
                    <Sparkles size={20} />
                  </span>
                  <p className="chat-empty__greeting">{active.greeting}</p>
                  <div className="prompt-chips">
                    {active.prompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => send(prompt)}
                        disabled={setupMissing}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((message) => <MessageRow key={message.id} message={message} />)
              )}
            </div>

            {setupMissing ? (
              <div className="chat-alert chat-alert--setup" role="status">
                <div>
                  <strong>Live API not configured</strong>
                  <span>
                    Add <code>GROQ_API_KEY</code> in your hosting environment, then redeploy.
                  </span>
                </div>
              </div>
            ) : error ? (
              <div className="chat-alert chat-alert--error" role="alert">
                <div>
                  <strong>Request failed</strong>
                  <span>{error}</span>
                </div>
                {canRetry ? (
                  <button type="button" onClick={retry}>
                    <Refresh size={12} /> Retry
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="chat-input">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={onKeyDown}
                rows={1}
                placeholder={
                  setupMissing ? "Configure the API key to start chatting" : `Message ${active.name}…`
                }
                aria-label={`Message ${active.name}`}
                spellCheck={false}
                disabled={setupMissing}
              />
              <button
                type="button"
                className={`send-btn ${busy ? "is-stop" : ""}`}
                onClick={() => send()}
                disabled={!busy && (setupMissing || !input.trim())}
                aria-label={busy ? "Stop generating" : "Send message"}
              >
                {busy ? <Square size={16} /> : <Send size={17} />}
              </button>
            </div>

            <div className="chat-foot">
              <span className="chat-foot__hint">
                <Zap size={12} /> Enter to send · Shift + Enter for a new line
              </span>
              {stats ? (
                <span className="chat-stats" aria-live="polite">
                  {stats.ttftMs !== null ? `${stats.ttftMs} ms first token` : "streamed"}
                  {stats.tps !== null ? ` · ${stats.tps} tok/s` : ""}
                  {stats.tokens !== null ? ` · ${stats.tokens} tokens` : ""}
                </span>
              ) : null}
              <button type="button" onClick={clearChat} disabled={!messages.length}>
                <Refresh size={12} /> Reset
              </button>
            </div>
          </div>

          <aside className="chat-rail" aria-label="Persona controls">
            <div className="rail-block">
              <span className="rail-label">Active persona</span>
              <div className="persona-tabs" role="tablist" aria-label="Choose persona">
                {PERSONA_ORDER.map((id) => {
                  const item = PERSONAS[id];
                  const selected = id === persona;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      className={`persona-tab ${selected ? "is-active" : ""}`}
                      onClick={() => selectPersona(id)}
                      style={{ "--tone": item.color } as CSSProperties}
                    >
                      <span className="persona-tab__dot" />
                      <span className="persona-tab__body">
                        <strong>{item.name}</strong>
                        <small>{item.tagline}</small>
                      </span>
                      {selected ? <Check size={14} /> : null}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`swap-toast ${swap ? "is-visible" : ""}`} aria-live="polite">
              <Refresh size={14} />
              <span>
                {swap
                  ? `Routing to ${swap.name} · next reply`
                  : "Switch personas any time"}
              </span>
            </div>

            <div className="rail-block">
              <span className="rail-label">Inference policy</span>
              <div className="policy-grid">
                <PolicyStat
                  label="Intent"
                  value={lastIntent ?? "awaiting prompt"}
                  accent={active.color}
                />
                <PolicyStat label="Max tokens" value={budget ? String(budget) : "—"} />
                <PolicyStat label="Temperature" value={active.temperature.toFixed(1)} />
                <PolicyStat label="Decoding" value={active.sampling} />
              </div>
              <p className="rail-note">
                Intent detection picks the token budget; the persona selects the system prompt and
                sampling policy.
              </p>
            </div>

            <div className="rail-block rail-block--note">
              <span className="rail-label">Live inference</span>
              <p>
                {live?.configured ? (
                  <>
                    Streaming from <b>{live.model}</b> through a server-side proxy. The API key
                    never reaches the browser.
                  </>
                ) : live ? (
                  <>
                    Set <code>GROQ_API_KEY</code> to enable the playground. See the deploy tab in
                    Quickstart.
                  </>
                ) : (
                  <>Checking the inference endpoint…</>
                )}
              </p>
              <a href="#quickstart" className="rail-link">
                Setup &amp; deploy <span aria-hidden="true">→</span>
              </a>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
