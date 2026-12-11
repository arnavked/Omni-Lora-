# Omni-LoRA Assistant

**One base model. Every personality.** Omni-LoRA is a multi-persona inference stack: a self-hosted 4-bit Qwen2.5-7B with hot-swapped LoRA adapters, plus a live hosted playground that streams real completions from the Groq API.

[![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![PEFT](https://img.shields.io/badge/PEFT-LoRA-8b5cf6)](https://huggingface.co/docs/peft)
[![Quantization](https://img.shields.io/badge/Quantization-4--bit%20NF4-22d3ee)](https://huggingface.co/docs/bitsandbytes)
[![Groq](https://img.shields.io/badge/Live%20inference-Groq-f55036)](https://groq.com/)
[![Vercel](https://img.shields.io/badge/Web-Vercel-000000?logo=vercel)](https://vercel.com/)
[![License](https://img.shields.io/badge/License-MIT-34d399)](LICENSE)
[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/arnavked/Omni-Lora-/blob/main/Omni_Lora.ipynb)

[**Live playground**](#live-playground-groq) · [**Run in Colab**](https://colab.research.google.com/github/arnavked/Omni-Lora-/blob/main/Omni_Lora.ipynb) · [**Report an issue**](https://github.com/arnavked/Omni-Lora-/issues)

---

## Two ways to run it

| Path | What runs | Needs a GPU? |
| --- | --- | --- |
| **Hosted playground** (this site) | Vite front end + a Vercel edge function that streams from Groq with persona system prompts. | No |
| **Self-hosted LoRA stack** (`app.py`, notebook) | One frozen 4-bit Qwen2.5-7B with three PEFT adapters, hot-swapped with `model.set_adapter()`. | Yes |

The hosted path gives you a working product immediately. The self-hosted path demonstrates the adapter mechanism that gives the project its name.

---

## Live playground (Groq)

The browser never sees an API key. Requests go to `/api/chat`, a Vercel Edge Function that:

1. validates the persona, intent, and conversation history;
2. attaches `GROQ_API_KEY` on the server;
3. calls Groq's OpenAI-compatible chat completions API with `stream: true`;
4. pipes the SSE stream back to the browser.

The client parses the stream, renders Markdown and code blocks incrementally, and shows time-to-first-token, throughput, and completion tokens. Stop, retry, and error states are handled in the UI.

### Environment variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `GROQ_API_KEY` | Yes | — | Server-side key. Never exposed to the browser. |
| `GROQ_MODEL` | No | `openai/gpt-oss-120b` | Any chat model available on your Groq account. If the configured model is retired, the function falls back to an available one. |
| `GROQ_BASE_URL` | No | `https://api.groq.com/openai/v1` | Point at a compatible gateway or a mock for testing. |

Copy `.env.example` to `.env` for local development. On Vercel, add the same names in **Project → Settings → Environment Variables** and apply them to Production and Preview.

### Local development

```bash
npm install
cp .env.example .env      # then set GROQ_API_KEY
npm run dev               # http://localhost:5173
```

`vite.config.ts` mounts the same `api/chat.ts` handler as dev middleware, so local streaming behaves like production without the Vercel CLI.

### Production build

```bash
npm run build             # type-check + bundle to dist/
npm run preview           # serve dist (front end only; /api needs Vercel)
```

### Deploy to Vercel

1. Push the repo to GitHub.
2. Open [vercel.com/new](https://vercel.com/new) and import the repository.
3. Framework preset: **Vite** (pinned in `vercel.json`).
4. Add `GROQ_API_KEY` under Environment Variables.
5. Deploy. Vercel builds the site and deploys `api/chat.ts` as an Edge Function automatically.

Every push to the production branch redeploys both the site and the function.

---

## Why Omni-LoRA?

Serving multiple personalities usually means serving multiple fine-tuned checkpoints: more VRAM, more cold starts, and a separate GPU bill per behavior. Omni-LoRA decouples *knowledge* from *behavior*.

- **One backbone.** Qwen2.5-7B is loaded once, frozen, and quantized to 4-bit NF4.
- **Three adapters.** ~0.1% of parameters are trainable; each persona is a small set of LoRA weights.
- **Runtime hot-swap.** `model.set_adapter(name)` changes behavior between requests. The base model stays in memory.
- **Intent-aware decoding.** A lightweight intent check allocates 320–1,400 new tokens per request and selects the persona's sampling policy.

---

## What's in the repo

| Path | What it is |
| --- | --- |
| `src/` | Vite + React + TypeScript front end with the live streaming playground. |
| `api/chat.ts` | Edge Function: auth, validation, Groq SSE proxy, health endpoint. |
| `app.py` | Standalone Gradio app: loads the 4-bit model, attaches adapters, trains (optional), serves the streaming UI. |
| `Omni_Lora.ipynb` | Colab walkthrough that reuses the same engine and UI as `app.py`. |
| `requirements.txt` | Python dependencies for the LoRA stack. |
| `vercel.json` | Explicit Vite build settings; the edge function is zero-config. |
| `.env.example` | Local environment template. |

---

## Architecture

### Hosted path

```mermaid
graph LR
    Browser[Browser] -->|POST /api/chat| Edge[Vercel Edge Function]
    Edge -->|Bearer key| Groq[Groq API]
    Groq -->|SSE tokens| Edge
    Edge -->|SSE tokens| Browser
```

### Self-hosted LoRA path

```mermaid
graph TD
    User([User prompt]) --> UI[Gradio UI]
    UI --> Processor{Request processor}
    Processor -->|classify| Intent[Intent detector]
    Processor -->|allocate| Budget[Token budget]
    Intent --> Controller[Adapter controller]
    Budget --> Controller
    Controller -->|set_adapter| Active[Active LoRA adapter]
    Base["Qwen2.5-7B<br/>4-bit NF4 · frozen"] -.->|backbone| Merged[Merged forward pass]
    Active -.->|weights| Merged
    Merged --> Stream[TextIteratorStreamer]
    Stream -->|token stream| UI
```

---

## Personas & decoding policy

| Persona | Adapter | Voice | Hosted decoding | Local decoding |
| --- | --- | --- | --- | --- |
| 🎩 Executive | `executive_mode` | Concise, decisive, legal-safe | temperature 0.2, top-p 1.0 | Greedy (`do_sample=False`) |
| 🏴‍☠️ Pirate | `pirate_mode` | Bold, nautical, theatrical | temperature 0.8, top-p 0.95 | Sampled (0.6, top-p 0.92) |
| 💬 Bestie | `bestie_mode` | Casual, friendly, Gen-Z | temperature 0.8, top-p 0.95 | Sampled (0.6, top-p 0.92) |

Hosted token budgets: `fact → 320`, `code → 1,400`, `email → 900`, `general → 900`.

---

## Self-hosted LoRA stack

### Google Colab (fastest)

1. Open [`Omni_Lora.ipynb`](https://colab.research.google.com/github/arnavked/Omni-Lora-/blob/main/Omni_Lora.ipynb).
2. Set **Runtime → Change runtime type → T4 GPU**.
3. Run the four cells. Training takes a few minutes on a 1% data slice.
4. The last cell launches the Gradio UI with a shareable link.

### Local GPU

```bash
git clone https://github.com/arnavked/Omni-Lora-.git
cd Omni-Lora-
python -m venv .venv

# Windows: .venv\Scripts\activate
source .venv/bin/activate

pip install -r requirements.txt
python app.py
```

Requirements: NVIDIA GPU with ~16 GB VRAM, Python 3.10+, a CUDA build of PyTorch. The first run downloads the Qwen2.5-7B checkpoint.

### Train the adapters

```bash
python app.py --train          # train, save to ./adapters, then launch
python app.py --train --share  # also create a temporary public link
```

Saved adapters live in `./adapters/<persona>/` and are loaded automatically on later runs. Without `--train` and without saved adapters, the app launches with fresh identity adapters — the personas still differ through their system prompts, but they are **not fine-tuned**.

### CLI flags

| Flag | Default | Description |
| --- | --- | --- |
| `--model` | `Qwen/Qwen2.5-7B-Instruct` | Base model id (or `OMNI_MODEL_ID`). |
| `--train` | off | Train all three adapters before launching. |
| `--adapters-dir` | `adapters` | Directory containing one subdirectory per adapter. |
| `--no-4bit` | off | Disable NF4 (CPU/debug; a 7B model is very slow). |
| `--share` | off | Create a temporary Gradio share link. |
| `--host` / `--port` | `127.0.0.1` / `7860` | Bind address. |

---

## Engineering notes

- **Server-side keys.** `GROQ_API_KEY` is read only inside the edge function. It is never bundled into client code or sent to the browser.
- **Streaming proxy.** The function returns `upstream.body` directly with `cache-control: no-transform` and `x-accel-buffering: no`, so tokens are not buffered.
- **Validation.** Personas are whitelisted, message count and length are capped, and the last turn must be from the user.
- **Quantization** — 4-bit NF4 with double quantization via `bitsandbytes`; compute dtype is fp16. The quantized 7B model fits in under 6 GB of VRAM in practice.
- **Adapter switching** — PEFT keeps the backbone frozen. `set_adapter()` flips which adapter is active for the next forward pass; no checkpoint is reloaded or merged permanently.
- **Training stability** — gradient checkpointing, input gradients enabled, batch size 1 with gradient accumulation, per-adapter training in one runtime session.

---

## Project structure

```text
Omni-Lora-/
├── api/
│   └── chat.ts             # Edge Function: Groq SSE proxy + health
├── app.py                  # Gradio app + model/training engine
├── Omni_Lora.ipynb         # Colab walkthrough
├── requirements.txt
├── .env.example
├── index.html              # Vite entry
├── package.json
├── vercel.json
├── public/
│   ├── favicon.svg
│   ├── og.png
│   └── robots.txt
└── src/
    ├── App.tsx             # page composition
    ├── styles.css          # design system
    ├── components/
    │   ├── Playground.tsx  # live streaming chat
    │   ├── Sections.tsx    # architecture, features, metrics, FAQ
    │   ├── StackVisual.tsx # hero model stack
    │   └── Icons.tsx
    └── lib/
        ├── api.ts          # streaming client + SSE parser
        └── personas.ts     # persona metadata, intents, budgets
```

---

## Limitations

- **Hosted personas are prompt-conditioned.** They run on a production model, but fidelity comes from the system prompt, not from trained LoRA weights.
- **The adapters are a demo.** The notebook trains each adapter for one epoch on 1% of `openassistant-guanaco`. That proves the mechanism; production adapters need curated data and evaluation.
- **Groq rate limits.** Free and low-tier keys have request and token limits. The UI surfaces 429s and offers a retry.
- **Single-request streaming.** The playground streams one completion at a time; the local Gradio queue also runs one generation at a time. Continuous batching is on the roadmap.
- **Prompt-injection surface.** Chat input is user-controlled. Do not give the hosted endpoint tools or private data without adding moderation and authorization.
- **Measure your own memory.** Local VRAM numbers depend on context length, batch size, and CUDA/driver versions.

---

## Roadmap

- [x] Live hosted playground with streaming and error handling.
- [ ] Persist and version adapters independently from the base checkpoint.
- [ ] FastAPI inference service with per-persona routing.
- [ ] Adapter marketplace / plugin loader.
- [ ] Per-user rate limits and conversation storage.
- [ ] Continuous batching for concurrent personas.
- [ ] Per-adapter evaluation harness.

---

## License

MIT — see [LICENSE](LICENSE).

Built by [@arnavked](https://github.com/arnavked). If this project is useful, a star helps.
