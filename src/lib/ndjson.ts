// Reads an NDJSON stream from our API routes and calls onEvent for each line.
export async function readNdjson(res: Response, onEvent: (evt: { type: string; [k: string]: unknown }) => void) {
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const evt = JSON.parse(line);
      if (evt.type === "error") throw new Error(evt.message);
      onEvent(evt);
    }
  }
}
