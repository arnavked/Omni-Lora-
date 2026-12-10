# Omni-LoRA Assistant

**One base model. Every personality.** Omni-LoRA keeps a single 4-bit quantized Qwen2.5-7B resident and hot-swaps lightweight LoRA adapters at runtime — Executive, Pirate, and Bestie — without reloading the 14 GB checkpoint.

[![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![PEFT](https://img.shields.io/badge/PEFT-LoRA-8b5cf6)](https://huggingface.co/docs/peft)
[![Quantization](https://img.shields.io/badge/Quantization-4--bit%20NF4-22d3ee)](https://huggingface.co/docs/bitsandbytes)
[![Vercel](https://img.shields.io/badge/Web-Vercel-000000?logo=vercel)](https://vercel.com/)
[![License](https://img.shields.io/badge/License-MIT-34d399)](LICENSE)
[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/arnavked/Omni-Lora-/blob/main/Omni_Lora.ipynb)

[**Web showcase**](#-web-showcase--vercel) · [**Run in Colab**](https://colab.research.google.com/github/arnavked/Omni-Lora-/blob/main/Omni_Lora.ipynb) · [**Report an issue**](https://github.com/arnavked/Omni-Lora-/issues)

---

## Why Omni-LoRA?

Serving multiple personalities usually means serving multiple fine-tuned checkpoints: more VRAM, more cold starts, and a separate GPU bill per behavior. Omni-LoRA decouples *knowledge* from *behavior*.

- **One backbone.** Qwen2.5-7B is loaded once, frozen, and quantized to 4-bit NF4.
- **Three adapters.** ~0.1% of parameters are trainable; each persona is a small set of LoRA weights.
- **Runtime hot-swap.** `model.set_adapter(name)` changes behavior between requests. The base model stays in memory.
- **Intent-aware decoding.** A lightweight intent check allocates 96–512 new tokens per request and selects the persona's sampling policy.

This is a **systems proof-of-concept** for efficient PEFT deployment, not a production persona product. See [Limitations](#-limitations).

---

## What's in the repo

| Path | What it is |
| --- | --- |
| `app.py` | Standalone Gradio app: loads the model, attaches adapters, trains (optional), and serves the streaming UI. |
| `Omni_Lora.ipynb` | Colab walkthrough. Uses the same engine and UI as `app.py`, step by step. |
| `src/` | The Vercel-deployable Vite + React + TypeScript showcase with an interactive demo. |
| `requirements.txt` | Python dependencies for inference and training. |
| `vercel.json` | Explicit Vite build settings for Vercel. |

> The browser demo is **simulated** so it works without a GPU. Real inference happens in `app.py` or the notebook.

---

## Architecture

```mermaid
graph TD
    subgraph Client["Client layer"]
        User([User prompt]) --> UI[Gradio / web UI]
    end

    subgraph Orchestration["Orchestration layer"]
        UI --> Processor{Request processor}
        Processor -->|classify| Intent[Intent detector]
        Processor -->|allocate| Budget[Token budget]
        Intent --> Controller[Adapter controller]
        Budget --> Controller
    end

    subgraph Inference["Inference engine"]
        Controller -->|set_adapter| Active[Active LoRA adapter]
        Base["Qwen2.5-7B<br/>4-bit NF4 · frozen"] -.->|backbone| Merged[Merged forward pass]
        Active -.->|weights| Merged
        Merged --> Stream[TextIteratorStreamer]
    end

    Stream -->|token stream| UI
```

1. **Client** collects the prompt and the selected persona.
2. **Orchestration** classifies intent, allocates a token budget, and selects the adapter.
3. **Inference** runs the frozen backbone with the active adapter and streams tokens back without a model reload.

---

## Personas & decoding policy

| Persona | Adapter | Voice | Decoding | Budget |
| --- | --- | --- | --- | --- |
| 🎩 Executive | `executive_mode` | Concise, decisive, legal-safe | Greedy (`do_sample=False`) | 96–512 tokens by intent |
| 🏴‍☠️ Pirate | `pirate_mode` | Bold, nautical, theatrical | Sampled (temperature 0.6, top-p 0.92) | 96–512 tokens by intent |
| 💬 Bestie | `bestie_mode` | Casual, friendly, Gen-Z | Sampled (temperature 0.6, top-p 0.92) | 96–512 tokens by intent |

Intent mapping: `fact → 96`, `code → 256`, `general → 256`, `email → 512`.

---

## Quickstart

### Option A — Google Colab (fastest)

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/arnavked/Omni-Lora-/blob/main/Omni_Lora.ipynb)

1. Open the notebook.
2. Set **Runtime → Change runtime type → T4 GPU**.
3. Run the four cells. Training takes a few minutes on a 1% data slice.
4. The last cell launches the Gradio UI with a shareable link.

### Option B — Local GPU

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

## Web showcase → Vercel

The `src/` app is a fully static Vite + React + TypeScript site with a persona playground, architecture diagram, metrics, quickstart, and FAQ. It is designed to deploy on Vercel in one import.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production bundle in dist/
npm run preview  # preview the production build
```

### Deploy

1. Push the repo to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import `arnavked/Omni-Lora-`.
3. Framework preset: **Vite** (already pinned in `vercel.json`).
   - Build command: `npm run build`
   - Output directory: `dist`
4. Deploy. No environment variables are required.

Or from the CLI:

```bash
npm i -g vercel
vercel --prod
```

**Why the model doesn't run on Vercel:** Vercel serves the static front end and short-lived functions. CUDA inference needs a GPU host (Colab, a Hugging Face Space, RunPod, or your own server). The playground is intentionally client-side and labeled as simulated. To go live, point the playground at your GPU API (see the roadmap).

---

## Engineering notes

- **Quantization** — 4-bit NF4 with double quantization via `bitsandbytes`; compute dtype is fp16. The quantized 7B model fits in under 6 GB of VRAM in practice, leaving headroom for activations and KV cache on a 16 GB T4/L4.
- **Adapter switching** — PEFT keeps the backbone frozen. `set_adapter()` flips which adapter is active for the next forward pass; no checkpoint is reloaded or merged permanently.
- **Streaming** — `TextIteratorStreamer` plus a background generation thread; the UI receives token-by-token updates.
- **Training stability** — gradient checkpointing, input gradients enabled, batch size 1 with gradient accumulation, and per-adapter training in a single runtime session.
- **Memory savings** — the >90% figure compares adapter tuning against full fine-tuning (which needs weights, gradients, and optimizer states). Treat it as a design target, not a benchmark; measure peak VRAM on your own hardware.

---

## Project structure

```text
Omni-Lora-/
├── app.py                  # Gradio app + model/training engine
├── Omni_Lora.ipynb         # Colab walkthrough
├── requirements.txt
├── index.html              # Vite entry (web showcase)
├── package.json
├── vercel.json
├── public/
│   └── favicon.svg
└── src/
    ├── App.tsx             # page composition
    ├── styles.css          # design system
    ├── components/
    │   ├── Playground.tsx  # simulated persona playground
    │   ├── Sections.tsx    # architecture, features, metrics, FAQ
    │   ├── StackVisual.tsx # hero model stack
    │   └── Icons.tsx
    └── lib/
        └── personas.ts     # persona copy + demo response engine
```

---

## Limitations

- **Demo ≠ model.** The web playground uses authored responses so it can run on Vercel. It does not call a model.
- **Persona quality is a demo.** The notebook trains each adapter for one epoch on 1% of `openassistant-guanaco`. That is enough to prove hot-swapping, not to produce production personas.
- **Single-request concurrency.** The Gradio queue runs one generation at a time; continuous batching is on the roadmap.
- **No adapter persistence on the web.** The browser has no access to the GPU or the saved weights.
- **Measure your own memory.** VRAM numbers depend on context length, batch size, and CUDA/driver versions.

---

## Roadmap

- [ ] Persist and version adapters independently from the base checkpoint.
- [ ] FastAPI inference service with per-persona routing.
- [ ] Adapter marketplace / plugin loader.
- [ ] Continuous batching for concurrent personas.
- [ ] Per-adapter RLHF and evaluation harness.
- [ ] Wire the web playground to a live GPU endpoint.

---

## License

MIT — see [LICENSE](LICENSE).

Built by [@arnavked](https://github.com/arnavked). If this project is useful, a star helps.
