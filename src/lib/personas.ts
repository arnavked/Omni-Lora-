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
      "Structured answers, no filler. Low-temperature decoding keeps the output decisive and audit-friendly.",
    color: "#60a5fa",
    glow: "rgba(96, 165, 250, 0.16)",
    temperature: 0.2,
    sampling: "Focused",
    traits: ["Decision-ready", "No follow-ups", "Code with tests"],
    prompts: [
      "Draft a concise project update email",
      "Write a retrying HTTP client with tests",
      "Should we ship this on a Friday?",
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
      "Higher-temperature sampling lets the persona lean into character while staying on task.",
    color: "#fbbf24",
    glow: "rgba(251, 191, 36, 0.16)",
    temperature: 0.8,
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
      "Sampled, emoji-friendly and conversational — a completely different voice on the same model.",
    color: "#f472b6",
    glow: "rgba(244, 114, 182, 0.16)",
    temperature: 0.8,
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

/** Mirrors the server-side budgets in api/chat.ts. */
export const TOKEN_BUDGET: Record<Intent, number> = {
  fact: 320,
  code: 1400,
  email: 900,
  general: 900,
};

export function detectIntent(text: string): Intent {
  const t = text.toLowerCase();
  if (/(code|function|script|api|bug|python|typescript|regex|refactor)/.test(t)) return "code";
  if (/(email|e-mail|mail|memo|draft a note)/.test(t)) return "email";
  if (/^(who|what|when|where|why|how|which|is |are |can |does |do )/.test(t)) return "fact";
  return "general";
}
