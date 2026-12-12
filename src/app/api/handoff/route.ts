import { buildHandoffGraph } from "@/lib/handoff";
import { keysFromRequest, providersFor } from "@/lib/providers";
import { streamGraph } from "@/lib/stream";

// MODULE 4 — Long session in, handoff note out (streamed node by node).
export async function POST(req: Request) {
  const keys = keysFromRequest(req);

  const body = await req.json();
  const input = {
    transcript: String(body.transcript ?? "").slice(0, 60000),
    model: String(body.model || "groq:llama-3.3-70b-versatile"),
  };
  if (!input.transcript.trim()) return Response.json({ error: "Paste a session transcript." }, { status: 400 });

  const missing = providersFor([input.model]).filter((p) => !keys[p]);
  if (missing.length) return Response.json({ error: `Add your ${missing[0]} API key in step 1 first.` }, { status: 401 });

  return streamGraph(() => buildHandoffGraph(keys), input);
}
