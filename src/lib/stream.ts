// Streams each LangGraph node update to the browser as NDJSON (one JSON object per line).
type Streamable = {
  stream: (input: never, opts: { streamMode: "updates" }) => Promise<AsyncIterable<Record<string, unknown>>>;
};

export function friendlyError(err: unknown): string {
  let raw = err instanceof Error ? err.message : String(err);
  if (/invalid_api_key|authentication_error|invalid x-api-key|incorrect api key|\b401\b/i.test(raw))
    raw = "A provider rejected your API key. Re-check it in step 1 (🔑 Keys) and click Test.";
  else if (/\b429\b|rate.?limit/i.test(raw)) raw = "Rate limit hit — wait a few seconds or switch to a smaller model.";
  else if (/insufficient_quota|credit balance|billing/i.test(raw))
    raw = "That provider account has no credit or quota left. Top it up or use another provider.";
  else if (/model.*(not found|decommissioned|does not exist)/i.test(raw))
    raw = "That model isn't available for your key. Click Test in step 1 and pick one from the list.";
  // Never echo anything that looks like a key back to the client.
  return raw.replace(/(gsk_|sk-ant-|sk-)[A-Za-z0-9_-]+/g, "$1***");
}

export function streamGraph(build: () => Streamable, input: unknown): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      try {
        const graph = build();
        for await (const chunk of await graph.stream(input as never, { streamMode: "updates" })) {
          for (const [node, update] of Object.entries(chunk)) send({ type: "node", node, update });
        }
        send({ type: "done" });
      } catch (err) {
        send({ type: "error", message: friendlyError(err) });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" },
  });
}
