# ==========================================
# CELL 1 — Install & Load Base Model
# ==========================================

!pip install -U transformers accelerate peft bitsandbytes gradio datasets

import torch
from transformers import AutoTokenizer, AutoModelForCausalLM, BitsAndBytesConfig

MODEL_ID = "Qwen/Qwen2.5-7B-Instruct"


print("Loading tokenizer...")
tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)

bnb_config = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_compute_dtype=torch.float16,
    bnb_4bit_use_double_quant=True
)

print("Loading model in 4-bit...")
model = AutoModelForCausalLM.from_pretrained(
    MODEL_ID,
    quantization_config=bnb_config,
    device_map="auto"
)

print("✅ Base model & tokenizer loaded.")

# ==========================================
# CELL 2 — Create 3 LoRA Adapters
# ==========================================

from peft import LoraConfig, get_peft_model

# Common LoRA config
lora_config = LoraConfig(
    r=16,
    lora_alpha=32,
    target_modules=["q_proj", "k_proj", "v_proj", "o_proj"],
    lora_dropout=0.05,
    bias="none",
    task_type="CAUSAL_LM"
)

# Wrap base model with LoRA
model = get_peft_model(model, lora_config)
print("Base LoRA wrapper applied.")

# Add adapters
model.add_adapter("executive_mode", lora_config)
model.add_adapter("pirate_mode", lora_config)
model.add_adapter("bestie_mode", lora_config)

# Default adapter
model.set_adapter("executive_mode")

model.print_trainable_parameters()

print("✅ LoRA adapters created:")
print(" - executive_mode")
print(" - pirate_mode")
print(" - bestie_mode")

# ==========================================
# CELL 3 — Training  All 3 LoRA Personalities
# ==========================================

from datasets import load_dataset
from transformers import Trainer, TrainingArguments, DataCollatorForLanguageModeling

# Safety
if model is None or tokenizer is None:
    raise RuntimeError("Run Cell 1 and Cell 2 first.")

# Training stability fixes
model.config.use_cache = False
model.gradient_checkpointing_enable()
model.enable_input_require_grads()

# --------------------------------------------------
# Load dataset (small subset for demo)
# --------------------------------------------------
print("Loading dataset...")
dataset = load_dataset("timdettmers/openassistant-guanaco", split="train[:1%]")

# --------------------------------------------------
# Tokenization
# --------------------------------------------------
def tokenize_fn(example):
    return tokenizer(
        example["text"],
        truncation=True,
        padding="max_length",
        max_length=512
    )

print("Tokenizing dataset...")
dataset = dataset.map(tokenize_fn, batched=True, remove_columns=dataset.column_names)

# --------------------------------------------------
# Data collator
# --------------------------------------------------
data_collator = DataCollatorForLanguageModeling(
    tokenizer=tokenizer,
    mlm=False
)

# --------------------------------------------------
# Train one adapter
# --------------------------------------------------
def train_adapter(adapter_name, output_dir):
    print(f"\n🧠 Training adapter: {adapter_name}")
    model.set_adapter(adapter_name)

    training_args = TrainingArguments(
        output_dir=output_dir,
        per_device_train_batch_size=1,
        gradient_accumulation_steps=8,
        num_train_epochs=1,
        learning_rate=2e-4,
        fp16=True,
        logging_steps=10,
        save_strategy="no",
        report_to="none"
    )

    trainer = Trainer(
        model=model,
        train_dataset=dataset,
        args=training_args,
        data_collator=data_collator
    )

    trainer.train()
    print(f"✅ {adapter_name} training completed.")

# --------------------------------------------------
# Train all personalities
# --------------------------------------------------
train_adapter("executive_mode", "./lora_exec")
train_adapter("pirate_mode", "./lora_pirate")
train_adapter("bestie_mode", "./lora_bestie")

print("\n🎭 All three LoRA personalities trained successfully.")

# ==========================================
# CELL 4 — Omni-LoRA Assistant (UI Polished v2)
# ==========================================

import gradio as gr
import threading
from transformers import TextIteratorStreamer

# -----------------------------
# SAFETY
# -----------------------------
if model is None or tokenizer is None:
    raise RuntimeError("Run Cell 1–3 before launching the UI.")

model.eval()

# -----------------------------
# CSS — Polished SaaS UI
# -----------------------------
CUSTOM_CSS = """
body {
    background-color: #f5f7fb;
    font-family: Inter, system-ui, sans-serif;
}

.header {
    padding: 16px 24px;
    border-bottom: 1px solid #e5e7eb;
    background: white;
}

.title {
    font-size: 26px;
    font-weight: 700;
    color: #111827;
}

.subtitle {
    font-size: 14px;
    color: #6b7280;
}

.status-badges span {
    background: #ecfdf5;
    color: #047857;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 12px;
    margin-right: 6px;
}

/* Sidebar */
.sidebar {
    background: white;
    border-radius: 12px;
    padding: 14px;
    box-shadow: 0 4px 10px rgba(0,0,0,0.05);
}

.persona-option {
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    padding: 10px;
    margin-bottom: 8px;
    background: #f9fafb;
}

.persona-title {
    font-weight: 600;
    color: #111827;
}

.persona-desc {
    font-size: 12px;
    color: #6b7280;
}

/* Chat bubbles */
.chatbot .message.user {
    background: #eef2ff !important;
    color: #1f2937 !important;
    border-radius: 10px !important;
    padding: 10px 12px !important;
    margin: 6px 0 !important;
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
}

.chatbot .message.bot {
    background: #f3f4f6 !important;
    color: #111827 !important;
    border-radius: 10px !important;
    padding: 10px 12px !important;
    margin: 6px 0 !important;
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
}

/* Prevent scroll-within-scroll feeling */
.chatbot {
    overflow-y: auto !important;
}

/* Processing indicator */
.processing {
    font-size: 13px;
    color: #2563eb;
    margin-top: 6px;
}

/* Input box */
textarea {
    border-radius: 12px !important;
}
"""

# -----------------------------
# SYSTEM PROMPTS
# -----------------------------
SYSTEM_PROMPTS = {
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
    "pirate_mode": "You are a Pirate Captain. Speak boldly with nautical slang and fun energy.",
    "bestie_mode": "You are a Gen-Z best friend assistant. Be casual, friendly, and emoji-friendly."
}

# -----------------------------
# INTENT + TOKEN BUDGET
# -----------------------------
def detect_intent(text):
    t = text.lower()
    if "code" in t or "function" in t or "program" in t:
        return "code"
    if "email" in t or "mail" in t:
        return "email"
    if t.startswith(("who", "what", "when", "where")):
        return "fact"
    return "general"

TOKEN_BUDGET = {
    "fact": 96,
    "code": 256,
    "email": 512,
    "general": 256
}

# -----------------------------
# STREAM FUNCTION
# -----------------------------
def chat_stream(message, history, persona, only_code):
    if not message:
        yield history, gr.update(visible=False)
        return

    model.set_adapter(persona)
    intent = detect_intent(message)
    max_tokens = TOKEN_BUDGET[intent]

    system_prompt = SYSTEM_PROMPTS[persona]
    if only_code:
        system_prompt += "\nReturn only code. No explanations."

    messages = [{"role": "system", "content": system_prompt}]
    for turn in history[-6:]:
        messages.append(turn)
    messages.append({"role": "user", "content": message})

    prompt = tokenizer.apply_chat_template(
        messages,
        tokenize=False,
        add_generation_prompt=True
    )

    inputs = tokenizer(prompt, return_tensors="pt").to(model.device)

    streamer = TextIteratorStreamer(
        tokenizer,
        skip_prompt=True,
        skip_special_tokens=True
    )

    gen_args = dict(
        **inputs,
        streamer=streamer,
        max_new_tokens=max_tokens,
        temperature=0.2 if persona == "executive_mode" else 0.6,
        do_sample=persona != "executive_mode",
        eos_token_id=tokenizer.eos_token_id
    )

    thread = threading.Thread(target=model.generate, kwargs=gen_args)
    thread.start()

    partial = ""
    for token in streamer:
        partial += token
        yield history + [
            {"role": "user", "content": message},
            {"role": "assistant", "content": partial.strip()}
        ], gr.update(visible=True)

# -----------------------------
# UI LAYOUT
# -----------------------------
with gr.Blocks(css=CUSTOM_CSS, title="Omni-LoRA Assistant") as demo:

    # Header
    with gr.Row(elem_classes="header"):
        with gr.Column(scale=3):
            gr.Markdown("<div class='title'>Omni-LoRA Assistant</div>")
            gr.Markdown("<div class='subtitle'>Multi-persona professional AI system</div>")
        with gr.Column(scale=2):
            gr.Markdown("""
            <div class="status-badges">
                <span>🟢 Model: Qwen2.5-7B</span>
                <span>🟢 Adapters Loaded: 3</span>
                <span>🟢 Streaming: Active</span>
            </div>
            """)

    # Main Layout
    with gr.Row():

        # LEFT PANEL — Sidebar
        with gr.Column(scale=1, elem_classes="sidebar"):
            gr.Markdown("### Select Persona")

            persona = gr.Radio(
                choices=[
                    "executive_mode",
                    "pirate_mode",
                    "bestie_mode"
                ],
                value="executive_mode",
                label=None
            )

            gr.Markdown("""
<div class="persona-option">
  <div class="persona-title">Executive</div>
  <div class="persona-desc">Professional, legal-safe, concise</div>
</div>
<div class="persona-option">
  <div class="persona-title">Pirate</div>
  <div class="persona-desc">Fun, creative, dramatic</div>
</div>
<div class="persona-option">
  <div class="persona-title">Bestie</div>
  <div class="persona-desc">Casual, friendly, Gen-Z</div>
</div>
""")

            only_code = gr.Checkbox(label="Only code mode")

        # RIGHT PANEL — Chat
        with gr.Column(scale=3):
            chatbot = gr.Chatbot(height=520, elem_classes="chatbot")

            processing = gr.Markdown(
                "⏳ Assistant is thinking...",
                visible=False,
                elem_classes="processing"
            )

            msg = gr.Textbox(
                placeholder="Write an email, generate code, make decisions, or ask factual questions…",
                show_label=False
            )

            msg.submit(
                chat_stream,
                inputs=[msg, chatbot, persona, only_code],
                outputs=[chatbot, processing]
            ).then(lambda: "", None, msg)

            gr.Button("Clear Chat").click(lambda: [], None, chatbot)

print("🚀 Launching Omni-LoRA Assistant…")
demo.queue()
demo.launch(share=True)

