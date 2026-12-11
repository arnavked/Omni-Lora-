import type { Intent, PersonaId } from "./personas";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface TokenUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

export interface HealthInfo {
  ok: boolean;
  configured: boolean;
  model: string;
}

export interface StreamResult {
  model: string | null;
  usage: TokenUsage | null;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function fetchHealth(signal?: AbortSignal): Promise<HealthInfo> {
  const response = await fetch("/api/chat", {
    headers: { accept: "application/json" },
    signal,
  });

  if (!response.ok) {
    throw new ApiError(`Health check failed (${response.status}).`, response.status);
  }

  const data = (await response.json()) as Partial<HealthInfo>;
  return {
    ok: data.ok === true,
    configured: data.configured === true,
    model: typeof data.model === "string" ? data.model : "unknown",
  };
}

export async function streamChat(options: {
  persona: PersonaId;
  intent: Intent;
  messages: ChatTurn[];
  signal: AbortSignal;
  onDelta: (delta: string) => void;
}): Promise<StreamResult> {
  const { persona, intent, messages, signal, onDelta } = options;

  const response = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "text/event-stream",
    },
    body: JSON.stringify({ persona, intent, messages }),
    signal,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const payload = (await response.json()) as { error?: unknown };
      if (typeof payload.error === "string" && payload.error.trim()) {
        message = payload.error.trim();
      }
    } catch {
      // keep the status-based message
    }
    throw new ApiError(message, response.status);
  }

  if (!response.body) {
    throw new ApiError("The server returned an empty stream.", 502);
  }

  const model = response.headers.get("x-omni-model");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let usage: TokenUsage | null = null;
  let buffer = "";

  const handleLine = (line: string) => {
    const clean = line.replace(/\r$/, "");
    if (!clean.startsWith("data:")) return;

    const payload = clean.slice(5).trim();
    if (!payload || payload === "[DONE]") return;

    let event: {
      choices?: Array<{ delta?: { content?: string } }>;
      usage?: TokenUsage;
    };
    try {
      event = JSON.parse(payload) as typeof event;
    } catch {
      return;
    }

    const delta = event.choices?.[0]?.delta?.content;
    if (typeof delta === "string" && delta.length > 0) {
      onDelta(delta);
    }
    if (event.usage && typeof event.usage === "object") {
      usage = event.usage ?? usage;
    }  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) handleLine(line);
  }

  buffer += decoder.decode();
  if (buffer) handleLine(buffer);

  return { model, usage };
}
