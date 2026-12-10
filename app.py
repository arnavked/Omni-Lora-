"""Omni-LoRA Assistant.

A single 4-bit quantized Qwen2.5-7B backbone with three LoRA adapters that are
hot-swapped at runtime. Run with a CUDA GPU:

    pip install -r requirements.txt
    python app.py                 # launch with fresh (untrained) adapters
    python app.py --train         # train all three adapters, then launch
    python app.py --share         # create a temporary public Gradio link

The adapters are saved to ./adapters after training and reloaded automatically
on the next run.
"""

from __future__ import annotations

import argparse
import os
import threading
from pathlib import Path
from typing import Iterable, Iterator

DEFAULT_MODEL = os.environ.get("OMNI_MODEL_ID", "Qwen/Qwen2.5-7B-Instruct")
DEFAULT_ADAPTER_DIR = Path(os.environ.get("OMNI_ADAPTER_DIR", "adapters"))

PERSONAS: dict[str, str] = {
    "executive_mode": "Executive",
    "pirate_mode": "Pirate",
    "bestie_mode": "Bestie",
}
LABEL_TO_ID = {label: persona_id for persona_id, label in PERSONAS.items()}

SYSTEM_PROMPTS: dict[str, str] = {
    "executive_mode": (
        "You are an executive-grade professional assistant.\n"
        "Rules:\n"
        "- Be concise, decisive, and legally neutral.\n"
        "- Answer only what is asked.\n"
        "- Do not ask follow-up questions.\n"
        "- Avoid emotion, blame, or narrative justification.\n"
        "- Assume outputs are legally discoverable.\n"
        "- When providing code: include failure handling, complexity, and tests."
    ),
    "pirate_mode": (
        "You are a Pirate Captain. Speak boldly with nautical slang and fun "
        "energy, but still answer the user's request accurately."
    ),
    "bestie_mode": (
        "You are a Gen-Z best friend assistant. Be casual, friendly, and "
        "emoji-friendly, but still answer the user's request accurately."
    ),
}

TOKEN_BUDGET = {"fact": 96, "code": 256, "email": 512, "general": 256}

CUSTOM_CSS = """
:root { color-scheme: dark; }
body, .gradio-container {
  background: #06060b !important;
  color: #f3f3f8 !important;
  font-family: Inter, system-ui, sans-serif !important;
}
.gradio-container { max-width: 1180px !important; margin: 0 auto !important; }
.omni-head {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
  gap: 16px; padding: 20px 0 18px; border-bottom: 1px solid rgba(255,255,255,.08);
}
.omni-brand { display: flex; align-items: center; gap: 13px; }
.omni-mark {
  width: 38px; height: 38px; display: grid; place-items: center; border-radius: 11px;
  font-family: "JetBrains Mono", monospace; font-weight: 700; font-size: 18px;
  color: #c4b5fd; background: rgba(139,92,246,.12);
  border: 1px solid rgba(167,139,250,.28);
}
.omni-brand h1 {
  margin: 0; font-size: 20px; letter-spacing: -.03em; font-weight: 700; color: #f3f3f8;
}
.omni-brand h1 span { color: #70708c; font-weight: 500; }
.omni-brand p { margin: 2px 0 0; font-size: 12px; color: #a2a2ba; }
.omni-chips { display: flex; flex-wrap: wrap; gap: 7px; }
.omni-chips span {
  font-family: "JetBrains Mono", monospace; font-size: 10px; color: #a2a2ba;
  padding: 5px 10px; border-radius: 99px;
  border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.03);
}
.omni-chips span.live { color: #6ee7b7; border-color: rgba(52,211,153,.3); }
.omni-chips span.live::before {
  content: ""; display: inline-block; width: 5px; height: 5px; margin-right: 6px;
  border-radius: 50%; background: #34d399; box-shadow: 0 0 7px #34d399;
  vertical-align: middle;
}
.omni-sidebar {
  background: rgba(255,255,255,.02) !important;
  border: 1px solid rgba(255,255,255,.075) !important;
  border-radius: 18px !important; padding: 16px !important;
}
.omni-sidebar h3 { margin: 0 0 10px !important; font-size: 12px !important; color: #a2a2ba !important;
  text-transform: uppercase; letter-spacing: .12em; }
.omni-note { font-size: 11px; line-height: 1.6; color: #70708c; }
.omni-note strong { color: #a2a2ba; }
#persona-radio label { font-size: 13px !important; }
#persona-radio { gap: 6px !important; }
.omni-chat {
  border: 1px solid rgba(255,255,255,.08) !important; border-radius: 18px !important;
  background: #08080e !important; overflow: hidden;
}
.omni-chat .message { border-radius: 12px !important; font-size: 13.5px !important; }
.omni-chat .message.user { background: #17172a !important; }
.omni-chat .message.bot { background: rgba(255,255,255,.03) !important; }
.omni-status { min-height: 24px; font-family: "JetBrains Mono", monospace; font-size: 11px; color: #70708c; }
.omni-input textarea { background: #0c0c16 !important; }
footer { display: none !important; }
"""


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Omni-LoRA multi-persona assistant")
    parser.add_argument("--model", default=DEFAULT_MODEL, help="Hugging Face model id")
    parser.add_argument("--train", action="store_true", help="fine-tune the three adapters first")
    parser.add_argument(
        "--adapters-dir",
        default=str(DEFAULT_ADAPTER_DIR),
        help="directory that contains one subdirectory per adapter",
    )
    parser.add_argument("--no-4bit", action="store_true", help="disable NF4 quantization (CPU/debug)")
    parser.add_argument("--share", action="store_true", help="create a public Gradio share link")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=7860)
    return parser.parse_args()


def detect_intent(text: str) -> str:
    lowered = text.lower()
    if any(word in lowered for word in ("code", "function", "script", "api", "bug", "python", "refactor")):
        return "code"
    if any(word in lowered for word in ("email", "e-mail", "mail", "memo")):
        return "email"
    if lowered.startswith(("who", "what", "when", "where", "why", "how", "which", "is ", "are ", "can ", "does ")):
        return "fact"
    return "general"


def _torch():
    import torch

    return torch


def load_base(model_id: str, load_in_4bit: bool):
    from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig

    torch = _torch()
    tokenizer = AutoTokenizer.from_pretrained(model_id)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    cuda = torch.cuda.is_available()
    if load_in_4bit and not cuda:
        raise SystemExit(
            "4-bit loading needs a CUDA GPU. Pass --no-4bit to load in float32 on CPU "
            "(a 7B model will be very slow and needs a lot of RAM)."
        )

    kwargs: dict = {"device_map": "auto", "torch_dtype": torch.float16 if cuda else torch.float32}
    if load_in_4bit:
        kwargs["quantization_config"] = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_compute_dtype=torch.float16,
            bnb_4bit_use_double_quant=True,
        )

    print("Loading tokenizer and base model...")
    model = AutoModelForCausalLM.from_pretrained(model_id, **kwargs)
    print("Base model loaded.")
    return model, tokenizer


def attach_adapters(base_model, adapter_dir: Path, *, trainable: bool):
    """Return a PEFT model with exactly the three named adapters attached."""
    from peft import LoraConfig, PeftModel, get_peft_model

    names = list(PERSONAS)
    has_saved = all((adapter_dir / name).exists() for name in names)

    if has_saved:
        print(f"Loading saved adapters from {adapter_dir}...")
        model = PeftModel.from_pretrained(
            base_model,
            str(adapter_dir / names[0]),
            adapter_name=names[0],
            is_trainable=trainable,
        )
        for name in names[1:]:
            model.load_adapter(
                str(adapter_dir / name),
                adapter_name=name,
                is_trainable=trainable,
            )
        model.set_adapter(names[0])
        return model, True

    print("No saved adapters found; creating fresh LoRA adapters.")
    config = LoraConfig(
        r=16,
        lora_alpha=32,
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj"],
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
    )
    model = get_peft_model(base_model, config, adapter_name=names[0])
    for name in names[1:]:
        model.add_adapter(name, config)
    model.set_adapter(names[0])
    return model, False


def train_adapters(model, tokenizer, adapter_dir: Path) -> None:
    from datasets import load_dataset
    from transformers import DataCollatorForLanguageModeling, Trainer, TrainingArguments

    torch = _torch()
    if not torch.cuda.is_available():
        raise SystemExit("Training requires a CUDA GPU.")

    model.config.use_cache = False
    model.gradient_checkpointing_enable()
    model.enable_input_require_grads()

    print("Loading training data (1% slice of openassistant-guanaco)...")
    dataset = load_dataset("timdettmers/openassistant-guanaco", split="train[:1%]")

    def tokenize(batch):
        return tokenizer(
            batch["text"],
            truncation=True,
            max_length=512,
            padding=False,
        )

    tokenized = dataset.map(tokenize, batched=True, remove_columns=dataset.column_names)
    collator = DataCollatorForLanguageModeling(tokenizer=tokenizer, mlm=False)

    for name in PERSONAS:
        print(f"Training adapter: {name}")
        model.set_adapter(name)
        args = TrainingArguments(
            output_dir=str(adapter_dir / name),
            per_device_train_batch_size=1,
            gradient_accumulation_steps=8,
            num_train_epochs=1,
            learning_rate=2e-4,
            fp16=True,
            logging_steps=10,
            save_strategy="no",
            report_to="none",
            remove_unused_columns=False,
        )
        trainer = Trainer(
            model=model,
            train_dataset=tokenized,
            args=args,
            data_collator=collator,
        )
        trainer.train()

    adapter_dir.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(str(adapter_dir))
    print(f"Adapters saved to {adapter_dir}")

    model.gradient_checkpointing_disable()
    model.config.use_cache = True


def _normalize_history(history: Iterable | None) -> list[dict[str, str]]:
    turns: list[dict[str, str]] = []
    for item in history or []:
        if isinstance(item, dict):
            role = item.get("role")
            content = item.get("content")
            if role in {"user", "assistant"} and isinstance(content, str) and content.strip():
                turns.append({"role": role, "content": content})
        elif isinstance(item, (list, tuple)) and len(item) == 2:
            user, assistant = item
            if str(user).strip():
                turns.append({"role": "user", "content": str(user)})
            if str(assistant).strip():
                turns.append({"role": "assistant", "content": str(assistant)})
    return turns[-12:]


def build_prompt(tokenizer, system_prompt: str, history, message: str) -> str:
    messages = [{"role": "system", "content": system_prompt}]
    messages.extend(_normalize_history(history))
    messages.append({"role": "user", "content": message})

    if getattr(tokenizer, "chat_template", None):
        return tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)

    lines = [system_prompt, ""]
    for turn in messages[1:]:
        lines.append(f"{turn['role'].capitalize()}: {turn['content']}")
    lines.append("Assistant:")
    return "\n".join(lines)


def stream_reply(model, tokenizer, message, history, persona_id, code_only):
    from transformers import TextIteratorStreamer

    system_prompt = SYSTEM_PROMPTS[persona_id]
    if code_only:
        system_prompt += "\nReturn only code, without explanations."

    intent = detect_intent(message)
    max_new_tokens = TOKEN_BUDGET[intent]
    prompt = build_prompt(tokenizer, system_prompt, history, message)
    inputs = tokenizer(prompt, return_tensors="pt").to(model.device)

    streamer = TextIteratorStreamer(
        tokenizer,
        skip_prompt=True,
        skip_special_tokens=True,
    )
    generate_kwargs = {
        **inputs,
        "streamer": streamer,
        "max_new_tokens": max_new_tokens,
        "eos_token_id": tokenizer.eos_token_id,
        "pad_token_id": tokenizer.pad_token_id or tokenizer.eos_token_id,
    }
    if persona_id == "executive_mode":
        generate_kwargs["do_sample"] = False
    else:
        generate_kwargs.update(do_sample=True, temperature=0.6, top_p=0.92)

    errors: list[Exception] = []

    def run_generation() -> None:
        try:
            model.generate(**generate_kwargs)
        except Exception as exc:  # surface the error in the chat instead of hanging
            errors.append(exc)
        finally:
            streamer.end()

    model.set_adapter(persona_id)
    thread = threading.Thread(target=run_generation, daemon=True)
    thread.start()

    partial = ""
    for token in streamer:
        partial += token
        if partial.strip():
            yield partial.strip(), intent, max_new_tokens

    thread.join(timeout=2)
    if errors:
        raise RuntimeError(str(errors[0])) from errors[0]


def build_ui(model, tokenizer, adapter_status: str):
    import gradio as gr

    # -----------------------------
    # UI
    # -----------------------------
    theme = gr.themes.Base(
        primary_hue="violet",
        neutral_hue="slate",
        font=["Inter", "system-ui", "sans-serif"],
        font_mono=["JetBrains Mono", "ui-monospace", "monospace"],
    )

    header = f"""
    <div class="omni-head">
      <div class="omni-brand">
        <span class="omni-mark">Λ</span>
        <div>
          <h1>Omni-LoRA <span>Assistant</span></h1>
          <p>One 4-bit Qwen2.5-7B backbone · three hot-swapped adapters</p>
        </div>
      </div>
      <div class="omni-chips">
        <span class="live">{adapter_status}</span>
        <span>4-bit NF4</span>
        <span>Streaming</span>
      </div>
    </div>
    """

    with gr.Blocks(theme=theme, css=CUSTOM_CSS, title="Omni-LoRA Assistant") as demo:
        gr.HTML(header)

        with gr.Row():
            with gr.Column(scale=1, min_width=250, elem_classes="omni-sidebar"):
                gr.Markdown("### Persona")
                persona = gr.Radio(
                    choices=[
                        ("🎩 Executive — concise & decisive", "Executive"),
                        ("🏴‍☠️ Pirate — bold & theatrical", "Pirate"),
                        ("💬 Bestie — casual & friendly", "Bestie"),
                    ],
                    value="Executive",
                    label=None,
                    elem_id="persona-radio",
                )
                code_only = gr.Checkbox(label="Code-only output", value=False)
                gr.Markdown(
                    "<div class='omni-note'><strong>Hot-swap:</strong> changing persona calls "
                    "<code>model.set_adapter()</code>. The base checkpoint is never reloaded."
                    "<br><br><strong>Decoding:</strong> Executive uses greedy decoding; Pirate and "
                    "Bestie sample at 0.6 temperature. Token budgets adapt to intent."
                    "</div>"
                )
                clear = gr.Button("New chat", variant="secondary", size="sm")

            with gr.Column(scale=3):
                chatbot = gr.Chatbot(
                    type="messages",
                    height=520,
                    show_label=False,
                    elem_classes="omni-chat",
                )
                status = gr.Markdown(
                    f"Ready · {adapter_status}",
                    elem_classes="omni-status",
                )
                with gr.Row():
                    msg = gr.Textbox(
                        placeholder="Ask for an email, some code, a decision, or a fact...",
                        show_label=False,
                        lines=1,
                        max_lines=6,
                        scale=9,
                        elem_classes="omni-input",
                    )
                    send = gr.Button("Send", variant="primary", scale=1, min_width=80)

                gr.Examples(
                    examples=[
                        ["Draft a concise project update email"],
                        ["Write a retrying HTTP client with tests"],
                        ["What does 4-bit NF4 quantization buy us?"],
                    ],
                    inputs=msg,
                    label="Try a prompt",
                )

        def respond(message, history, persona_label, only_code):
            message = (message or "").strip()
            history = _normalize_history(history)
            if not message:
                yield history, "Type a message first."
                return

            persona_id = LABEL_TO_ID.get(persona_label, "executive_mode")
            intent = detect_intent(message)
            budget = TOKEN_BUDGET[intent]
            working = f"⏳ Generating · **{persona_label}** · {intent} intent · {budget} tokens max"

            yield history, working
            assistant_text = ""
            try:
                for partial, intent, budget in stream_reply(
                    model, tokenizer, message, history, persona_id, bool(only_code)
                ):
                    assistant_text = partial
                    partial_history = history + [
                        {"role": "user", "content": message},
                        {"role": "assistant", "content": partial},
                    ]
                    yield partial_history, working

                final_history = history + [
                    {"role": "user", "content": message},
                    {"role": "assistant", "content": assistant_text},
                ]
                yield final_history, f"Ready · **{persona_label}** adapter · {intent} intent · {budget} tokens"
            except Exception as exc:
                error_history = history + [
                    {"role": "user", "content": message},
                    {
                        "role": "assistant",
                        "content": f"Generation failed: `{exc}`",
                    },
                ]
                yield error_history, "⚠️ Generation failed — check the console."

        outputs = [chatbot, status]
        send.click(respond, [msg, chatbot, persona, code_only], outputs).then(
            lambda: "", None, msg
        )
        msg.submit(respond, [msg, chatbot, persona, code_only], outputs).then(
            lambda: "", None, msg
        )
        clear.click(
            lambda: ([], "Ready · new session"),
            None,
            outputs,
        )

        gr.Markdown(
            "<div class='omni-note'>Runs locally on your GPU. To share, launch with "
            "<code>--share</code>. The notebook trains the same adapters step by step.</div>"
        )

    return demo


def main() -> None:
    args = parse_args()
    adapter_dir = Path(args.adapters_dir).expanduser()

    model, tokenizer = load_base(args.model, load_in_4bit=not args.no_4bit)
    model, loaded = attach_adapters(model, adapter_dir, trainable=args.train)

    if args.train:
        train_adapters(model, tokenizer, adapter_dir)
        loaded = True

    model.eval()

    if loaded:
        adapter_status = "3 trained adapters loaded"
    else:
        adapter_status = "fresh adapters — run --train"
        print(
            "\nWARNING: these adapters are freshly initialized (identity weights). "
            "The personas come from the system prompts only. Run `python app.py --train` "
            "to fine-tune them, or point --adapters-dir at saved adapters.\n"
        )

    demo = build_ui(model, tokenizer, adapter_status)
    demo.queue(default_concurrency_limit=1).launch(
        server_name=args.host,
        server_port=args.port,
        share=args.share,
        show_api=False,
    )


if __name__ == "__main__":
    main()
