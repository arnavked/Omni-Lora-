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
  chunkReply,
  detectIntent,
  draftReply,
  PERSONAS,
  PERSONA_ORDER,
  TOKEN_BUDGET,
  type Intent,
  type PersonaId,
} from "../lib/personas";
import { Check, Copy, Refresh, Send, Sparkles, Square, Zap } from "./Icons";

type Role = "user" | "assistant" | "system";

interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  persona?: PersonaId;
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
  const [isStreaming, setIsStreaming] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [lastIntent, setLastIntent] = useState<Intent | null>(null);
  const [swap, setSwap] = useState<{ name: string; id: number } | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<number | null>(null);
  const timeoutRefs = useRef<number[]>([]);
  const sequence = useRef(0);
  const swapTimer = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    timeoutRefs.current.forEach((id) => window.clearTimeout(id));
    timeoutRefs.current = [];
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const stopStreaming = useCallback(() => {
    clearTimers();
    setIsStreaming(false);
    setIsThinking(false);
    setMessages((prev) =>
      prev.filter((message) => !(message.role === "assistant" && !message.content.trim())),
    );
  }, [clearTimers]);

  useEffect(() => {
    return () => {
      clearTimers();
      if (swapTimer.current !== null) window.clearTimeout(swapTimer.current);
    };
  }, [clearTimers]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }, [messages, isThinking]);

  const send = useCallback(
    (raw?: string) => {
      if (isStreaming) {
        stopStreaming();
        return;
      }

      const text = (raw ?? input).trim();
      if (!text) return;

      clearTimers();
      const intent = detectIntent(text);
      const reply = draftReply(persona, text, intent);
      const chunks = chunkReply(reply);
      const userId = `u-${(sequence.current += 1)}`;
      const assistantId = `a-${(sequence.current += 1)}`;

      setLastIntent(intent);
      setMessages((prev) => [...prev, { id: userId, role: "user", content: text }]);
      setInput("");
      setIsStreaming(true);
      setIsThinking(true);

      const start = window.setTimeout(
        () => {
          setIsThinking(false);
          setMessages((prev) => [
            ...prev,
            { id: assistantId, role: "assistant", content: "", persona },
          ]);

          let cursor = 0;
          intervalRef.current = window.setInterval(
            () => {
              cursor += 1;
              const next = chunks.slice(0, cursor).join("");
              setMessages((prev) =>
                prev.map((message) =>
                  message.id === assistantId ? { ...message, content: next } : message,
                ),
              );
              if (cursor >= chunks.length) {
                if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
                intervalRef.current = null;
                setIsStreaming(false);
              }
            },
            prefersReducedMotion() ? 1 : 22,
          );
        },
        prefersReducedMotion() ? 0 : 420 + Math.min(text.length * 4, 520),
      );
      timeoutRefs.current.push(start);
    },
    [clearTimers, input, isStreaming, persona, stopStreaming],
  );

  const selectPersona = (next: PersonaId) => {
    if (next === persona) return;
    const wasStreaming = isStreaming;
    const hadConversation = messages.length > 0;
    stopStreaming();
    setPersona(next);

    if (hadConversation || wasStreaming) {
      sequence.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `s-${sequence.current}`,
          role: "system",
          content: `Adapter hot-swapped to ${PERSONAS[next].name} — base weights untouched.`,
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
    stopStreaming();
    setMessages([]);
    setLastIntent(null);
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
  const assistantBusy = isStreaming || isThinking;

  return (
    <section className="section playground-section" id="playground">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">
            <span className="eyebrow__dot" /> 01 — Interactive playground
          </span>
          <h2>
            Talk to three people.
            <br />
            <span className="serif">One model underneath.</span>
          </h2>
          <p>
            Switch adapters mid-conversation and watch the voice change. Every request is routed,
            budgeted and streamed exactly like the production pipeline.
          </p>
        </div>

        <div className="playground" style={{ "--accent": active.color } as CSSProperties}>
          <div className="chat-card">
            <div className="chat-card__head">
              <div className="chat-id">
                <span className="chat-id__avatar" style={{ color: active.color, background: active.glow }}>
                  {active.name.charAt(0)}
                </span>
                <div>
                  <strong>{active.name}</strong>
                  <span className="chat-id__meta">
                    {active.id} · <em style={{ color: active.color }}>adapter loaded</em>
                  </span>
                </div>
              </div>
              <span className={`chat-status ${assistantBusy ? "is-busy" : ""}`}>
                <i /> {assistantBusy ? "Streaming" : "Idle"}
              </span>
            </div>

            <div className="chat-scroll" ref={scrollRef} aria-live="polite">
              {messages.length === 0 ? (
                <div className="chat-empty">
                  <span className="chat-empty__icon" style={{ color: active.color, background: active.glow }}>
                    <Sparkles size={20} />
                  </span>
                  <p className="chat-empty__greeting">{active.greeting}</p>
                  <div className="prompt-chips">
                    {active.prompts.map((prompt) => (
                      <button key={prompt} type="button" onClick={() => send(prompt)}>
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((message) => (
                    <MessageRow key={message.id} message={message} />
                  ))}
                  {isThinking ? (
                    <div className="msg-row is-assistant">
                      <span
                        className="msg-avatar"
                        style={{ background: active.glow, color: active.color }}
                      >
                        <Sparkles size={15} />
                      </span>
                      <div className="msg-bubble assistant">
                        <TypingDots />
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </div>

            <div className="chat-input">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={onKeyDown}
                rows={1}
                placeholder={`Message ${active.name}…`}
                aria-label={`Message ${active.name}`}
                spellCheck={false}
              />
              <button
                type="button"
                className={`send-btn ${assistantBusy ? "is-stop" : ""}`}
                onClick={() => send()}
                aria-label={assistantBusy ? "Stop generating" : "Send message"}
              >
                {assistantBusy ? <Square size={16} /> : <Send size={17} />}
              </button>
            </div>
            <div className="chat-foot">
              <span>
                <Zap size={12} /> Enter to send · Shift + Enter for a new line
              </span>
              <button type="button" onClick={clearChat} disabled={!messages.length}>
                <Refresh size={12} /> Reset
              </button>
            </div>
          </div>

          <aside className="chat-rail" aria-label="Adapter controls">
            <div className="rail-block">
              <span className="rail-label">Active adapter</span>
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
                  ? `Hot-swapped to ${swap.name} · weights in place`
                  : "Hot-swap on adapter change"}
              </span>
            </div>

            <div className="rail-block">
              <span className="rail-label">Live inference policy</span>
              <div className="policy-grid">
                <PolicyStat label="Intent" value={lastIntent ?? "awaiting prompt"} accent={active.color} />
                <PolicyStat label="Max tokens" value={budget ? String(budget) : "—"} />
                <PolicyStat label="Temperature" value={active.temperature.toFixed(1)} />
                <PolicyStat label="Decoding" value={active.sampling} />
              </div>
              <p className="rail-note">
                Intent detection picks the token budget; persona picks the sampling policy. No
                prompt is re-tokenized against a new model.
              </p>
            </div>

            <div className="rail-block rail-block--note">
              <span className="rail-label">Demo mode</span>
              <p>
                Responses here are simulated in your browser. Real inference runs Qwen2.5-7B in
                4-bit with three PEFT adapters on a GPU.
              </p>
              <a href="#quickstart" className="rail-link">
                Run the real thing <span aria-hidden="true">→</span>
              </a>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
