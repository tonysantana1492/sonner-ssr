/** Read a small JSON command. Returns the response to send when the body is too large or malformed. */
export async function readCommand(request: Request, limit = 65536): Promise<{ command: unknown } | Response> {
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const decoder = new TextDecoder();
  let body = '',
    size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      body += decoder.decode(value, { stream: true });
    }
    return { command: JSON.parse(body + decoder.decode()) };
  } catch {
    return new Response(null, { status: 400 });
  }
}
