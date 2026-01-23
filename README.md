# Omni-LoRA Assistant


**Omni-LoRA Assistant demonstrates real-time LoRA hot-swapping for multi-persona inference on a single quantized LLM, enabling dynamic behavioral control without reloading the base model.**


![Python](https://img.shields.io/badge/Python-3.10%2B-blue)
![Architecture](https://img.shields.io/badge/Architecture-PEFT%20%2F%20LoRA-purple)
![Quantization](https://img.shields.io/badge/Quantization-4--bit%20NF4-green)
![License](https://img.shields.io/badge/License-MIT-gray)


---


## ⚡ Why Omni-LoRA?


Modern LLM applications often require multiple behavioral modes (e.g., professional, creative, casual) while running on constrained GPU memory. Reloading separate models for each task is inefficient and impractical in production systems.


**Omni-LoRA solves this by:**
* **Single Base Model:** Sharing one quantized base model instance across all personas.
* **Runtime Hot-Swapping:** Dynamically switching LoRA adapters at runtime during inference.
* **Memory Optimization:** Reducing VRAM usage by >90% compared to full fine-tuning.
* **Multi-Tenancy:** Enabling multi-persona deployment from a single model instance.


This project functions as a Proof-of-Concept for **systems-level LLM optimization**, focusing on inference efficiency rather than just generation quality.


---


## 🏗️ System Architecture


The system utilizes an adapter-based architecture to decouple the base knowledge (Qwen 2.5) from behavioral alignment (LoRA Adapters).

```mermaid
graph TD
    subgraph Client ["🖥️ Client Layer"]
        User([User Prompt]) --> UI[Gradio Interface]
    end

    subgraph Logic ["🧠 Orchestration Layer"]
        UI --> Processor{Request Processor}
        Processor -->|Analyze| Intent[Intent Detector]
        Processor -->|Calculate| Budget[Token Budget Allocator]
        Intent & Budget --> Manager[Adapter Controller]
    end

    subgraph Inference ["⚡ Inference Engine"]
        Manager -->|Hot-Swap| ActiveAdapter[Active LoRA Adapter]
        BaseModel["Qwen 2.5 Base Model<br/>(4-bit Quantized / Frozen)"] -.->|Backbone| Combined
        ActiveAdapter -.->|Weights| Combined[Merged Inference State]
        Combined --> Stream[TextIteratorStreamer]
    end

    Stream -->|Real-time Token Stream| UI
```

- System Architecture :  The system utilizes a Disaggregated Memory Architecture, separating the heavy base model from lightweight behavioral adapters.

- Orchestration Layer: Parallel processes handle intent classification and token budgeting to minimize latency before inference begins.

- Inference Engine: The Adapter Controller overlays active LoRA weights onto the frozen Qwen 2.5 backbone. This allows switching personas in milliseconds without reloading the 14GB+ base model.


## 🛠 Engineering Highlights

<details>
<summary><b>⚡ Efficient Quantization</b></summary>

- Uses 4-bit NF4 quantization via `bitsandbytes`
- Runs a 7B model in **< 6GB VRAM**
- Compatible with consumer GPUs (T4 / L4)

</details>

<details>
<summary><b>🔁 Runtime LoRA Composition</b></summary>

- Instant adapter switching using `model.set_adapter()`
- No base model reload required
- Zero inference downtime

</details>

<details>
<summary><b>📡 Streaming Inference</b></summary>

- Uses `TextIteratorStreamer`
- Background-threaded generation
- Token-by-token UI updates

</details>

<details>
<summary><b>🧠 Training Stability</b></summary>

- Gradient checkpointing enabled
- Input gradients activated
- Stable low-memory fine-tuning

</details>

<details>
<summary><b>📊 Resource Management</b></summary>

- Intent-based token budgeting
- Persona-dependent sampling policies
- Compute allocated by task complexity

</details>

## 🚀 Key Features

| Feature | Description |
|-------|------------|
| 🔄 LoRA Hot-Swapping | Switch personas instantly without reloading the model |
| ⚡ 4-bit Quantization | Run large models on consumer GPUs |
| 🧠 Intent Detection | Adaptive token budgeting |
| 📡 Streaming Output | Real-time generation |
| 🎭 Multi-Persona Control | Different personalities from one base model |

🧪 Adapter-Level Fine-Tuning


Parameter Efficient: Fine-tunes only LoRA parameters (≈0.1% of total model size).
Frozen Backbone: The Qwen 2.5 base model remains frozen to prevent catastrophic forgetting.
Multi-Adapter Training: Demonstrates training loop for multiple distinct adapters within a single runtime session.



## ⚙️ Configuration & Personalities

The system manages distinct inference parameters for each LoRA adapter to match the intended use case.

| Persona    | Purpose                                   | Sampling        | Temperature |
|-----------|-------------------------------------------|-----------------|-------------|
| Executive | Professional, concise, legal-safe responses | Off (Greedy)    | 0.2         |
| Pirate    | Creative roleplay, heavy styling           | On              | 0.6         |
| Bestie    | Casual, conversational, Gen-Z slang        | On              | 0.6         |




## 📦 Installation & Usage

> This project follows a sequential execution flow and is ideal for **Jupyter Notebooks** or **Google Colab**.  
> It is optimized for low-memory GPUs using 4-bit quantization.

---

### 🧩 Prerequisites

| Requirement | Details |
|------------|--------|
| 🖥 GPU | NVIDIA T4 (16GB) or higher recommended |
| 🐍 Python | 3.10+ |
| 📚 Libraries | `transformers`, `peft`, `bitsandbytes`, `accelerate`, `gradio`, `datasets` |

---

### ⚡ Quick Start

#### 1️⃣ Clone the Repository
```bash
git clone https://github.com/arnavked/Omni-Lora-.git
cd Omni-Lora-
```

2️⃣ Install Dependencies
```bash
pip install -U transformers accelerate peft bitsandbytes gradio datasets
```

3️⃣ Run the Application
```bash
python app.py
```

### 🧪 Optional (Colab Users)

- If running on Google Colab: !pip install -U transformers accelerate peft bitsandbytes gradio datasets

- Make sure GPU is enabled:

- Runtime → Change runtime type → GPU

### 📌 Notes

- First launch may take time due to model and adapter downloads

- LoRA adapters are hot-swapped at runtime without reloading the base model

- Streaming responses begin immediately after generation starts

## 🔮 Roadmap

-  State Persistence: Implement save/load logic to persist adapters independently from the base model.

-  API Deployment: Wrap the inference engine in a FastAPI/Flask service for multi-tenant usage.

-  Adapter Marketplace: Create a plugin architecture for loading external LoRA weights.

-   Batching Optimization: Implement continuous batching for handling concurrent requests across different personas.

-  RLHF Integration: Apply Reinforcement Learning from Human Feedback on individual adapters.

## 🎯 Who is this for?

- [ ] ML Engineers building multi-tenant, memory-constrained LLM systems.

- [ ] LLM Infrastructure Developers looking for efficient deployment patterns.

- [ ] Researchers exploring PEFT (Parameter-Efficient Fine-Tuning) deployment strategies.

- [ ] Startups building persona-driven assistants requiring low operational costs.


