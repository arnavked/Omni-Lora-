export type PersonaId = "executive_mode" | "pirate_mode" | "bestie_mode";
export type Intent = "code" | "email" | "fact" | "general";

export interface Persona {
  id: PersonaId;
  name: string;
  short: string;
  tagline: string;
  description: string;
  color: string;
  glow: string;
  temperature: number;
  sampling: string;
  traits: string[];
  prompts: string[];
  greeting: string;
}

export const PERSONAS: Record<PersonaId, Persona> = {
  executive_mode: {
    id: "executive_mode",
    name: "Executive",
    short: "Exec",
    tagline: "Concise. Decisive. Legal-safe.",
    description:
      "Structured answers, no filler. Greedy decoding keeps the output deterministic and audit-friendly.",
    color: "#60a5fa",
    glow: "rgba(96, 165, 250, 0.16)",
    temperature: 0,
    sampling: "Greedy",
    traits: ["Decision-ready", "No follow-ups", "Code with tests"],
    prompts: [
      "Draft a concise project update email",
      "Write a retrying HTTP client with tests",
      "What does 4-bit NF4 quantization buy us?",
    ],
    greeting:
      "Ready. Ask for a decision, a draft, or a code path — I'll keep it tight and put the risk up front.",
  },
  pirate_mode: {
    id: "pirate_mode",
    name: "Pirate",
    short: "Pirate",
    tagline: "Bold. Theatrical. Nautical.",
    description:
      "High-temperature sampling lets the adapter lean into character while staying on task.",
    color: "#fbbf24",
    glow: "rgba(251, 191, 36, 0.16)",
    temperature: 0.6,
    sampling: "Sampled",
    traits: ["Sea shanties", "Dramatic", "Still useful"],
    prompts: [
      "Explain LoRA like a sea shanty",
      "Write a function that hot-swaps adapters",
      "What's the fastest route to the treasure?",
    ],
    greeting:
      "Ahoy! Step aboard, matey. Name yer task — code, counsel, or a bit o' both — and we'll chart a course.",
  },
  bestie_mode: {
    id: "bestie_mode",
    name: "Bestie",
    short: "Bestie",
    tagline: "Casual. Warm. Very online.",
    description:
      "Sampled, emoji-friendly and conversational — the same weights, a completely different voice.",
    color: "#f472b6",
    glow: "rgba(244, 114, 182, 0.16)",
    temperature: 0.6,
    sampling: "Sampled",
    traits: ["Zero jargon", "Emoji ok", "Hype person"],
    prompts: [
      "Explain LoRA like we're at a party",
      "Write a cute Python snippet for me",
      "Should I ship this on a Friday?",
    ],
    greeting:
      "hiii 👋 okay so I'm your bestie for this chat — ask me anything, and I'll keep it real and zero boring.",
  },
};

export const PERSONA_ORDER: PersonaId[] = ["executive_mode", "pirate_mode", "bestie_mode"];

export const TOKEN_BUDGET: Record<Intent, number> = {
  fact: 96,
  code: 256,
  email: 512,
  general: 256,
};

export function detectIntent(text: string): Intent {
  const t = text.toLowerCase();
  if (/(code|function|script|api|bug|python|typescript|regex|refactor)/.test(t)) return "code";
  if (/(email|e-mail|mail|memo|draft a note)/.test(t)) return "email";
  if (/^(who|what|when|where|why|how|which|is |are |can |does |do )/.test(t)) return "fact";
  return "general";
}

function pick<T>(options: T[], seed: number): T {
  return options[Math.abs(seed) % options.length];
}

/* ------------------------------------------------------------------ *
 * Demo response engine.
 * This is intentionally client-side: the browser cannot run a 7B model.
 * Copy is authored per persona + intent so the playground feels real.
 * ------------------------------------------------------------------ */

const EXEC_EMAIL = `**Subject:** Project update — scope held, one dependency

Hi [Name],

Short version:

- **Status:** on track for the current milestone; no scope change requested.
- **Owner:** platform team. Checkpoint Friday, 10:00.
- **Risk:** data access slipping past Wednesday moves delivery by one week.
- **Decision needed:** approve the fallback read path if access is not granted by EOD Wednesday.

I'll send a one-page summary after the checkpoint. Flag anything material before then.

Best,`;

const EXEC_CODE = `**Approach.** A bounded retry wrapper with exponential backoff. Fail closed when attempts are exhausted.

\`\`\`python
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import TypeVar

T = TypeVar("T")

@dataclass(frozen=True)
class RetryPolicy:
    attempts: int = 3
    base_delay: float = 0.4

def with_retry(fn: Callable[[], T], policy: RetryPolicy = RetryPolicy()) -> T:
    last_error: Exception | None = None

    for attempt in range(policy.attempts):
        try:
            return fn()
        except Exception as exc:  # narrow to your transport error
            last_error = exc
            time.sleep(policy.base_delay * (2 ** attempt))

    raise RuntimeError("retries exhausted") from last_error
\`\`\`

**Complexity.** O(1) space. Worst-case latency grows geometrically with attempt count.

**Tests.**
- returns on the first successful call and never sleeps
- succeeds on a transient failure
- raises with the original error chained after the final attempt`;

const EXEC_FACT = `**Bottom line.** 4-bit NF4 cuts weight memory roughly 4× versus fp16 with a small quality cost, which is what makes a 7B model fit comfortably on a 16 GB T4.

**Why it holds.**
- Weights dominate memory at inference; KV cache is secondary at short context.
- NF4 stores weights in a 4-bit normal-float grid, with double quantization shrinking the scale metadata too.
- The base model stays frozen, so only adapter weights are trained and swapped.

**Practical read.** Budget for activations and KV cache, not just weights. Measure peak VRAM under your longest prompt before quoting a number.`;

const EXEC_GENERAL = `**Recommendation.** Ship the narrow version first and instrument it before widening scope.

**Reasoning.**
- A small, measurable surface gives you real usage data instead of projections.
- Rollback stays cheap while the blast radius is contained.
- The adapter boundary makes a later persona or model change additive, not a rewrite.

**Next action.** Define one success metric, one guardrail metric, and the exact rollback trigger. Then ship.`;

const PIRATE_GENERAL = `Arrr, listen close! Ye don't need a whole new galleon to change yer flag — that be the trick of it.

The base model be the hull: heavy, sturdy, loaded with all the general knowledge ye need. The LoRA adapters be the flags and figureheads — light as sailcloth, quick to hoist. Swap the flag, keep the hull. No dry dock, no reloadin' fourteen gigabytes of timber.

So when the wind shifts from "boardroom" to "pirate," ye just run \`model.set_adapter("pirate_mode")\` and keep sailin'. Same ship. New attitude. 🏴‍☠️`;

const PIRATE_CODE = `Avast! Here be a seaworthy adapter-swapper — no reloadin' the hull, just hoistin' a new flag:

\`\`\`python
from dataclasses import dataclass

@dataclass(frozen=True)
class Crew:
    base_model: object
    adapters: dict[str, object]
    active: str

    def hoist(self, name: str) -> str:
        if name not in self.adapters:
            raise KeyError(f"no such flag aboard: {name}")
        self.base_model.set_adapter(name)
        return f"Hoisted {name} — hull unchanged, sails full."

# one hull, three flags
crew = Crew(base_model=model, adapters=adapters, active="executive_mode")
crew.hoist("pirate_mode")
\`\`\`

**Watch the riggin'.** Guard the adapter name, keep the base frozen, and never share one mutable model across threads mid-generation.`;

const PIRATE_FACT = `Arrr, here be the short yarn:

**The hull** be Qwen2.5-7B, frozen and quantized to 4-bit NF4 — dense knowledge, light cargo.

**The flags** be LoRA adapters: small matrices bolted onto the attention layers. A few million parameters each, not billions.

**The trick** be that hoistin' a flag changes the ship's behavior without rebuildin' the ship. No reload. No extra galleon in the harbor. Just \`set_adapter()\` and away.

Savvy? One hull, many flags, and a very happy quartermaster. ⚓`;

const PIRATE_EMAIL = `**Subject:** Re: Voyage status — one reef, still on course

Ahoy [Name],

Quick dispatch from the bridge:

- **Course:** holdin' true toward the milestone. No mutiny, no scope creep.
- **Reef ahead:** data access. If it ain't cleared by Wednesday, we lose a week to the long way round.
- **Call to make:** approve the fallback channel before sundown Wednesday.

I'll send the chart after the Friday checkpoint. Signal me if the wind changes.

Fair winds,`;

const BESTIE_GENERAL = `okay so real talk — this is actually such a clean idea 👀

Think of the base model as your one friend who knows literally everything. The LoRA adapters are like different outfits: same person underneath, totally different vibe depending on what you put on. No need to clone your friend three times (which would be… a lot of VRAM, and also weird).

So you keep one 4-bit model loaded, swap the adapter, and boom — same brain, new personality. It's giving "one closet, infinite fits." 💅`;

const BESTIE_CODE = `okay okay here's a cute lil snippet that does the thing ✨

\`\`\`python
PERSONAS = ["executive_mode", "pirate_mode", "bestie_mode"]

def switch_vibe(model, persona: str) -> str:
    """same model, new energy — no reload, no drama"""
    if persona not in PERSONAS:
        raise ValueError(f"{persona!r} isn't in the group chat")
    model.set_adapter(persona)
    return f"ok {persona} is live, we're so back"

# it's literally one line
switch_vibe(model, "bestie_mode")
\`\`\`

tiny, readable, and it won't break on you. add a test for the bad-name case and you're golden 💛`;

const BESTIE_FACT = `okay so basically?? 4-bit NF4 is compression for model weights, and it's kind of genius 🧠

- normal models store each weight in 16 bits; NF4 squeezes it into ~4
- that's like 4x less memory for basically the same vibes
- the "NF" means normal-float — the values are placed on a bell-curve grid, so the common ones stay accurate
- and it lets a 7B model chill on a 16GB GPU instead of needing a whole server

so yeah: same personality energy, way smaller suitcase. that's the whole tea ☕`;

const BESTIE_EMAIL = `**Subject:** quick update (promise it's short lol)

hey [Name]! 💛

super quick recap so nobody's confused:

- **where we're at:** on track, no scope chaos
- **who's on it:** platform team, checkpoint friday
- **the one risk:** data access. if it slips past wednesday we're a week behind
- **the ask:** approve the fallback by wednesday EOD

that's literally it. I'll send a summary after friday. lmk if anything feels off!!`;

export function draftReply(persona: PersonaId, message: string, intent: Intent): string {
  const seed = message.length + (message.charCodeAt(0) || 0);
  const topic = message.replace(/\s+/g, " ").trim();
  const shortTopic = topic.length > 64 ? `${topic.slice(0, 61)}…` : topic;

  if (persona === "executive_mode") {
    if (intent === "email") return EXEC_EMAIL;
    if (intent === "code") return EXEC_CODE;
    if (intent === "fact") return pick([EXEC_FACT, EXEC_FACT], seed);
    return (EXEC_GENERAL + `\n\n**On “${shortTopic}”:** keep the first iteration small enough to measure in a week.`).trim();
  }

  if (persona === "pirate_mode") {
    if (intent === "email") return PIRATE_EMAIL;
    if (intent === "code") return PIRATE_CODE;
    if (intent === "fact") return PIRATE_FACT;
    return (PIRATE_GENERAL + `\n\nNow, about “${shortTopic}” — hoist the flag and let's chart it. ⚓`).trim();
  }

  if (intent === "email") return BESTIE_EMAIL;
  if (intent === "code") return BESTIE_CODE;
  if (intent === "fact") return BESTIE_FACT;
  return (BESTIE_GENERAL + `\n\nand to your point about “${shortTopic}” — yes, do it, but make it measurable first 😌`).trim();
}

export function chunkReply(text: string): string[] {
  const parts = text.split(/(\s+)/).filter(Boolean);
  const chunks: string[] = [];
  let buffer = "";

  for (let i = 0; i < parts.length; i += 1) {
    buffer += parts[i];
    if (i % 4 === 3) {
      chunks.push(buffer);
      buffer = "";
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks.length ? chunks : [text];
}
