import { useState, type CSSProperties, type ReactNode } from "react";
import { PERSONAS, PERSONA_ORDER, type PersonaId } from "../lib/personas";
import {
  ArrowRight,
  ArrowUpRight,
  BoltCircle,
  Book,
  Check,
  ChevronDown,
  Cpu,
  Gauge,
  Github,
  Globe,
  Layers,
  Lock,
  Refresh,
  Route,
  Shield,
  Sparkles,
  Terminal,
  Zap,
} from "./Icons";

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

export function SectionHead({
  index,
  label,
  title,
  copy,
}: {
  index: string;
  label: string;
  title: ReactNode;
  copy?: string;
}) {
  return (
    <div className="section-head" data-reveal>
      <span className="eyebrow">
        <span className="eyebrow__dot" /> {index} — {label}
      </span>
      <h2>{title}</h2>
      {copy ? <p>{copy}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Architecture                                                        */
/* ------------------------------------------------------------------ */

const STAGES = [
  {
    label: "Client layer",
    icon: <Terminal size={16} />,
    title: "Prompt in, persona out",
    items: ["Gradio chat interface", "Persona selector", "Token stream renderer"],
    code: "user → prompt + persona",
  },
  {
    label: "Orchestration",
    icon: <Route size={16} />,
    title: "Route before you generate",
    items: ["Intent detection", "Token budget allocator", "Adapter controller"],
    code: "route(intent) → budget",
  },
  {
    label: "Inference engine",
    icon: <Cpu size={16} />,
    title: "One backbone, hot-swapped",
    items: ["Frozen Qwen2.5-7B / NF4", "Active LoRA adapter", "TextIteratorStreamer"],
    code: "model.set_adapter(name)",
  },
];

export function Architecture() {
  return (
    <section className="section" id="architecture">
      <div className="container">
        <SectionHead
          index="02"
          label="Architecture"
          title={
            <>
              Small adapters.
              <br />
              <span className="serif">One heavy backbone.</span>
            </>
          }
          copy="Base knowledge and behavior are decoupled. The local Gradio stack keeps one frozen 7B backbone resident and swaps adapters; the hosted playground routes the same personas through a managed API."
        />

        <div className="arch" data-reveal>
          {STAGES.map((stage, index) => (
            <div className="arch-slot" key={stage.label}>
              <div className="arch-stage">
                <div className="arch-stage__top">
                  <span className="arch-icon">{stage.icon}</span>
                  <span className="arch-label">{stage.label}</span>
                  <span className="arch-step">0{index + 1}</span>
                </div>
                <strong>{stage.title}</strong>
                <ul>
                  {stage.items.map((item) => (
                    <li key={item}>
                      <Check size={12} /> {item}
                    </li>
                  ))}
                </ul>
                <code>{stage.code}</code>
              </div>
              {index < STAGES.length - 1 ? (
                <div className="arch-connector" aria-hidden="true">
                  <span className="arch-connector__line" />
                  <span className="arch-connector__dot" />
                  <ArrowRight size={15} />
                </div>
              ) : null}
            </div>
          ))}
        </div>

        <div className="arch-foot" data-reveal>
          <div>
            <Shield size={15} />
            <span>
              <b>Frozen backbone.</b> No catastrophic forgetting and no duplicated general
              knowledge.
            </span>
          </div>
          <div>
            <Refresh size={15} />
            <span>
              <b>In-place swaps.</b> Switching persona never touches the 14 GB base checkpoint.
            </span>
          </div>
          <div>
            <Gauge size={15} />
            <span>
              <b>Budgeted decoding.</b> Factual questions get 320 tokens; code gets 1,400.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Features                                                            */
/* ------------------------------------------------------------------ */

const FEATURES = [
  {
    icon: <Refresh size={18} />,
    title: "Runtime hot-swap",
    body: "Swap adapter weights between requests with a single call. The base model and tokenizer stay resident in memory.",
    code: 'model.set_adapter("pirate_mode")',
    wide: true,
  },
  {
    icon: <Cpu size={18} />,
    title: "4-bit NF4",
    body: "A 7B model in under 6 GB of VRAM, so it runs on a T4 or L4 — not a cluster.",
    stat: "< 6 GB",
    wide: false,
  },
  {
    icon: <Zap size={18} />,
    title: "Streaming by default",
    body: "TextIteratorStreamer plus a background thread means the first token lands while the rest is still decoding.",
    stat: "token-by-token",
    wide: false,
  },
  {
    icon: <Layers size={18} />,
    title: "Multi-adapter training",
    body: "Three adapters are trained in a single runtime session against the same frozen backbone.",
    stat: "3 in 1",
    wide: false,
  },
  {
    icon: <Gauge size={18} />,
    title: "Intent-aware budgets",
    body: "A lightweight intent classifier allocates 320–1,400 new tokens per request instead of one blanket limit.",
    stat: "320 → 1,400",
    wide: false,
  },
  {
    icon: <Lock size={18} />,
    title: "Frozen base weights",
    body: "Only ~0.1% of parameters are trainable. Fewer weights move, less memory is spent, and the core model can't drift.",
    stat: "≈0.1% tuned",
    wide: true,
  },
];

export function Features() {
  return (
    <section className="section" id="features">
      <div className="container">
        <SectionHead
          index="03"
          label="Capabilities"
          title={
            <>
              Built for constrained GPUs,
              <br />
              <span className="serif">not infinite budgets.</span>
            </>
          }
          copy="Every design choice targets the same goal: keep one model warm and make behavior cheap to change."
        />

        <div className="bento" data-reveal>
          {FEATURES.map((feature) => (
            <article key={feature.title} className={`feature ${feature.wide ? "is-wide" : ""}`}>
              <span className="feature__icon">{feature.icon}</span>
              <div className="feature__body">
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </div>
              {feature.code ? <code className="feature__code">{feature.code}</code> : null}
              {feature.stat ? <span className="feature__stat">{feature.stat}</span> : null}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Personas                                                            */
/* ------------------------------------------------------------------ */

const SAMPLES: Record<PersonaId, { prompt: string; reply: string }> = {
  executive_mode: {
    prompt: "Status on the migration?",
    reply:
      "On track. One dependency: data access. If it slips past Wednesday, delivery moves a week. Decision needed by EOD.",
  },
  pirate_mode: {
    prompt: "Why not reload the model?",
    reply:
      "Why rebuild the galleon to change the flag? Hoist a new adapter and keep sailin' — the hull stays put.",
  },
  bestie_mode: {
    prompt: "Explain the swap thing?",
    reply:
      "one closet, infinite fits 💅 same base model, different adapter, zero reload drama.",
  },
};

function tryPersona(id: PersonaId) {
  window.dispatchEvent(new CustomEvent("omni:persona", { detail: id }));
  const target = document.getElementById("playground");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

export function Personas() {
  return (
    <section className="section" id="personas">
      <div className="container">
        <SectionHead
          index="04"
          label="Personas"
          title={
            <>
              Same weights.
              <br />
              <span className="serif">Completely different rooms.</span>
            </>
          }
          copy="The adapter changes the voice and the decoding policy. The knowledge underneath never changes."
        />

        <div className="persona-grid" data-reveal>
          {PERSONA_ORDER.map((id) => {
            const persona = PERSONAS[id];
            const sample = SAMPLES[id];
            return (
              <article
                key={id}
                className="persona-card"
                style={
                  {
                    "--tone": persona.color,
                    "--tone-soft": persona.glow,
                  } as CSSProperties
                }
              >
                <div className="persona-card__top">
                  <span className="persona-card__mark">
                    <Sparkles size={16} />
                  </span>
                  <div>
                    <h3>{persona.name}</h3>
                    <span className="mono">{persona.id}</span>
                  </div>
                </div>
                <p className="persona-card__desc">{persona.description}</p>
                <div className="persona-card__traits">
                  {persona.traits.map((trait) => (
                    <span key={trait}>{trait}</span>
                  ))}
                </div>
                <div className="mini-chat">
                  <span className="mini-chat__prompt">{sample.prompt}</span>
                  <span className="mini-chat__reply">{sample.reply}</span>
                </div>
                <div className="persona-card__foot">
                  <span>
                    temp <b>{persona.temperature.toFixed(1)}</b> · {persona.sampling.toLowerCase()}
                  </span>
                  <button type="button" onClick={() => tryPersona(id)}>
                    Try {persona.short} <ArrowUpRight size={13} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Metrics                                                             */
/* ------------------------------------------------------------------ */

export function Metrics() {
  return (
    <section className="section" id="performance">
      <div className="container">
        <SectionHead
          index="05"
          label="Why it matters"
          title={
            <>
              Three personas.
              <br />
              <span className="serif">One memory bill.</span>
            </>
          }
          copy="Serving separate fine-tunes means separate checkpoints, separate cold starts, and a GPU bill per personality. Omni-LoRA keeps one process warm."
        />

        <div className="metrics" data-reveal>
          <div className="metric-card metric-card--hero">
            <span className="metric-kicker">Footprint</span>
            <strong>&gt;90%</strong>
            <span className="metric-label">less VRAM than full fine-tuning</span>
            <div className="compare">
              <div className="compare-row">
                <span>Full fine-tune</span>
                <div className="compare-bar">
                  <i className="is-full" />
                </div>
              </div>
              <div className="compare-row">
                <span>Omni-LoRA</span>
                <div className="compare-bar">
                  <i className="is-omni" />
                </div>
              </div>
            </div>
            <p className="metric-note">
              Illustrative split based on the project's documented memory target, not a benchmark
              run.
            </p>
            <div className="metric-chips">
              <span>
                <b>3</b> personas
              </span>
              <span>
                <b>1</b> process
              </span>
              <span>
                <b>0</b> reloads
              </span>
            </div>
          </div>

          <div className="metric-stack">
            <div className="metric-card">
              <span className="metric-kicker">
                <Cpu size={13} /> Base checkpoint
              </span>
              <strong>&lt; 6 GB</strong>
              <span className="metric-label">7B model at 4-bit NF4 on a 16 GB GPU</span>
            </div>
            <div className="metric-card">
              <span className="metric-kicker">
                <Refresh size={13} /> Persona switch
              </span>
              <strong>0</strong>
              <span className="metric-label">base-model reloads across the whole session</span>
            </div>
            <div className="metric-card">
              <span className="metric-kicker">
                <BoltCircle size={13} /> Adapters
              </span>
              <strong>3 / 1</strong>
              <span className="metric-label">personas served by a single model process</span>
            </div>
          </div>
        </div>

        <div className="metrics-foot" data-reveal>
          <span>
            <Gauge size={14} /> Measure peak VRAM with your own context length before quoting
            numbers.
          </span>
          <span>
            <Shield size={14} /> Quality depends on adapter training data — the self-hosted adapter
            path is a mechanism demo.
          </span>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Quickstart                                                          */
/* ------------------------------------------------------------------ */

const REPO = "https://github.com/arnavked/Omni-Lora-";
const NOTEBOOK = `${REPO}/blob/main/Omni_Lora.ipynb`;
const COLAB = `https://colab.research.google.com/github/arnavked/Omni-Lora-/blob/main/Omni_Lora.ipynb`;

function CommandBlock({
  lines,
  label,
  showPrompt = true,
}: {
  lines: string[];
  label: string;
  showPrompt?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="command">
      <div className="command__bar">
        <span>{label}</span>
        <button type="button" onClick={copy}>
          {copied ? <Check size={13} /> : <Terminal size={13} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre>
        {lines.map((line, index) => (
          <div key={index} className="command__line">
            <span className="command__prompt">
              {!showPrompt || line.startsWith("#") ? "" : "$"}
            </span>
            <code className={line.startsWith("#") ? "is-comment" : ""}>{line}</code>
          </div>
        ))}
      </pre>
    </div>
  );
}

const LOCAL_COMMANDS = [
  "git clone https://github.com/arnavked/Omni-Lora-.git",
  "cd Omni-Lora-",
  "pip install -r requirements.txt",
  "python app.py",
];

const TRAIN_COMMANDS = [
  "# optional: train the three adapters before launching",
  "python app.py --train --share",
];

export function Quickstart() {
  const [tab, setTab] = useState<"local" | "colab" | "deploy">("local");

  return (
    <section className="section" id="quickstart">
      <div className="container">
        <SectionHead
          index="06"
          label="Quickstart"
          title={
            <>
              From clone to chat
              <br />
              <span className="serif">in one session.</span>
            </>
          }
          copy="Run the LoRA stack on your own GPU, open it in Colab, or deploy the live Groq-powered playground to Vercel."
        />

        <div className="start" data-reveal>
          <div className="start-main">
            <div className="tabs" role="tablist" aria-label="Setup method">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "local"}
                className={tab === "local" ? "is-active" : ""}
                onClick={() => setTab("local")}
              >
                <Terminal size={14} /> Local GPU
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "colab"}
                className={tab === "colab" ? "is-active" : ""}
                onClick={() => setTab("colab")}
              >
                <BoltCircle size={14} /> Google Colab
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "deploy"}
                className={tab === "deploy" ? "is-active" : ""}
                onClick={() => setTab("deploy")}
              >
                <Globe size={14} /> Vercel + Groq
              </button>
            </div>

            {tab === "local" ? (
              <div className="start-panel">
                <CommandBlock label="terminal" lines={LOCAL_COMMANDS} />
                <CommandBlock label="optional — train adapters" lines={TRAIN_COMMANDS} />
                <p className="start-note">
                  Requires an NVIDIA GPU with 16 GB VRAM, Python 3.10+, and a recent CUDA build of
                  PyTorch. First launch downloads the Qwen2.5-7B checkpoint.
                </p>
              </div>
            ) : tab === "colab" ? (
              <div className="start-panel">
                <ol className="colab-steps">
                  <li>
                    <span>1</span>
                    <div>
                      <b>Open the notebook</b>
                      <p>Launch Omni_Lora.ipynb in Colab with a T4 GPU runtime.</p>
                    </div>
                  </li>
                  <li>
                    <span>2</span>
                    <div>
                      <b>Run cells 1–3</b>
                      <p>Loads the 4-bit base model, attaches three adapters, and trains them.</p>
                    </div>
                  </li>
                  <li>
                    <span>3</span>
                    <div>
                      <b>Launch the UI</b>
                      <p>Cell 4 starts the Gradio app and prints a shareable link.</p>
                    </div>
                  </li>
                </ol>
                <a className="btn btn--primary btn--full" href={COLAB} target="_blank" rel="noreferrer">
                  <BoltCircle size={16} /> Open in Colab <ArrowUpRight size={15} />
                </a>
                <p className="start-note">
                  Runtime → Change runtime type → T4 GPU. The full flow fits comfortably in the
                  free tier's memory budget.
                </p>
              </div>
            ) : (
              <div className="start-panel">
                <ol className="colab-steps">
                  <li>
                    <span>1</span>
                    <div>
                      <b>Import the repository</b>
                      <p>
                        Open vercel.com/new and select arnavked/Omni-Lora-. The Vite preset is
                        pinned in vercel.json.
                      </p>
                    </div>
                  </li>
                  <li>
                    <span>2</span>
                    <div>
                      <b>Add the API key</b>
                      <p>
                        Project → Settings → Environment Variables → <code>GROQ_API_KEY</code>.
                        Apply it to Production and Preview.
                      </p>
                    </div>
                  </li>
                  <li>
                    <span>3</span>
                    <div>
                      <b>Deploy</b>
                      <p>
                        Vercel builds the Vite site and the <code>/api/chat</code> edge function
                        automatically.
                      </p>
                    </div>
                  </li>
                </ol>
                <CommandBlock
                  label="environment variables"
                  showPrompt={false}
                  lines={[
                    "# required",
                    "GROQ_API_KEY=gsk_...",
                    "# optional model override",
                    "GROQ_MODEL=openai/gpt-oss-120b",
                  ]}
                />
                <p className="start-note">
                  The key is read only inside the edge function and never reaches the browser.
                  Change models with an env var — no code change or redeploy of the client.
                </p>
              </div>
            )}
          </div>

          <aside className="start-side">
            <span className="rail-label">Project links</span>
            <a href={REPO} target="_blank" rel="noreferrer">
              <Github size={17} />
              <span>
                <b>GitHub repository</b>
                <small>Source, notebook, issues</small>
              </span>
              <ArrowUpRight size={14} />
            </a>
            <a href={NOTEBOOK} target="_blank" rel="noreferrer">
              <Book size={17} />
              <span>
                <b>Omni_Lora.ipynb</b>
                <small>The full walkthrough</small>
              </span>
              <ArrowUpRight size={14} />
            </a>
            <a href={COLAB} target="_blank" rel="noreferrer">
              <BoltCircle size={17} />
              <span>
                <b>Colab notebook</b>
                <small>GPU included, zero setup</small>
              </span>
              <ArrowUpRight size={14} />
            </a>
            <div className="start-side__note">
              <Sparkles size={15} />
              <p>
                <b>Hosted playground:</b> Vite front end plus one edge function on Vercel.
                <br />
                <b>LoRA stack:</b> a GPU host running app.py or the notebook.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */

const FAQS = [
  {
    q: "What powers the live playground?",
    a: "The browser streams from a Vercel edge function that calls Groq's OpenAI-compatible API with a persona-specific system prompt. The API key stays on the server. The local app.py and notebook run the LoRA hot-swap stack on a GPU instead.",
  },
  {
    q: "How does adapter hot-swapping actually work?",
    a: "PEFT keeps the base model frozen and attaches small low-rank matrices to specific layers. model.set_adapter(name) changes which adapter is active for the next forward pass — no checkpoint is reloaded and no weights are merged permanently.",
  },
  {
    q: "Are the personas production quality?",
    a: "The hosted personas run on a production model with carefully written system prompts, so answers are reliable. Persona fidelity is only as strong as the prompt. The LoRA adapters are a systems demo trained briefly on a 1% slice of openassistant-guanaco — real adapters need curated data and an evaluation loop.",
  },
  {
    q: "Which model does the playground use?",
    a: "openai/gpt-oss-120b by default. Set the GROQ_MODEL environment variable to any chat model available on your Groq account, then redeploy. The model id is resolved on the server, so no client code changes. If a model is retired, the proxy detects the failure and retries with an available model.",
  },
  {
    q: "Can the inference server be deployed on Vercel?",
    a: "Yes for this architecture: Vercel serves the Vite front end and the /api/chat edge function that proxies Groq, so inference streams without a GPU host. Running the 7B LoRA model itself still needs a GPU host such as a Hugging Face Space, RunPod, or your own server.",
  },
  {
    q: "What would you build next?",
    a: "The roadmap covers persisted adapters, a FastAPI inference service, an adapter marketplace, continuous batching, and per-adapter evaluation. The hosted path could also add conversation storage, per-user rate limits, and usage analytics.",
  },
];

export function FAQ() {
  return (
    <section className="section" id="faq">
      <div className="container faq-wrap">
        <div className="faq-intro" data-reveal>
          <SectionHead
            index="07"
            label="FAQ"
            title={
              <>
                The honest
                <br />
                <span className="serif">fine print.</span>
              </>
            }
            copy="What runs where, where the API key lives, and what to measure before you quote a number."
          />
          <a className="btn btn--ghost" href={REPO} target="_blank" rel="noreferrer">
            <Github size={15} /> Ask on GitHub
          </a>
        </div>

        <div className="faq-list" data-reveal>
          {FAQS.map((item, index) => (
            <details key={item.q} open={index === 0}>
              <summary>
                <span>{item.q}</span>
                <ChevronDown size={17} />
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
