/** SSE terminal frames for OpenAI-compatible chat streams (mirrors src/lib/chat.ts). */
export function streamTerminalSseLines(turnOk: boolean, continuationFailed: boolean): string[] {
  if (continuationFailed) {
    return [`data: ${JSON.stringify({ error: "AI service error" })}\n\n`];
  }
  if (turnOk) {
    return ["data: [DONE]\n\n"];
  }
  return [`data: ${JSON.stringify({ error: "incomplete_response" })}\n\n`];
}