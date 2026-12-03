export type ChatMessage = { role: string; content: unknown };

export type ChatRequestValidation =
  | { ok: true; messages: ChatMessage[] }
  | { ok: false; status: number; error: string };

export function validateChatMessages(input: unknown): ChatRequestValidation {
  if (!Array.isArray(input)) {
    return { ok: false, status: 400, error: "messages must be a non-empty array" };
  }
  if (input.length === 0) {
    return { ok: false, status: 400, error: "messages must be a non-empty array" };
  }
  const messages: ChatMessage[] = [];
  for (const entry of input) {
    if (!entry || typeof entry !== "object") {
      return { ok: false, status: 400, error: "each message must include role and content" };
    }
    const role = (entry as { role?: unknown }).role;
    const content = (entry as { content?: unknown }).content;
    if (typeof role !== "string" || !role.trim()) {
      return { ok: false, status: 400, error: "each message must include role and content" };
    }
    if (content === undefined || content === null) {
      return { ok: false, status: 400, error: "each message must include role and content" };
    }
    messages.push({ role, content });
  }
  return { ok: true, messages };
}