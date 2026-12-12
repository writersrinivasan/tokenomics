import { buildGraph, type Mode, type Techniques } from "@/lib/graph";
import { keysFromRequest, providersFor } from "@/lib/providers";
import { streamGraph } from "@/lib/stream";

// ⚙️ Run-time agent endpoint. Streams every node's update to the browser as NDJSON.
export async function POST(req: Request) {
  // BYOK: keys come from the browser on every request. They are never stored or logged.
  const keys = keysFromRequest(req);
  const body = await req.json();

  const t = body.techniques ?? {};
  const input = {
    question: String(body.question ?? "").slice(0, 40000),
    mode: (["normal", "caveman", "ponytail"].includes(body.mode) ? body.mode : "normal") as Mode,
    smallModel: String(body.smallModel || "groq:llama-3.1-8b-instant"),
    strongModel: String(body.strongModel || "groq:llama-3.3-70b-versatile"),
    threshold: Number(body.threshold ?? 120),
    techniques: {
      cache: t.cache !== false,
      autoRoute: !!t.autoRoute,
      toon: t.toon !== false,
      compress: t.compress !== false,
    } satisfies Techniques,
  };
  if (!input.question.trim()) return Response.json({ error: "Type a request for the agent." }, { status: 400 });

  const missing = providersFor([input.smallModel, input.strongModel]).filter((p) => !keys[p]);
  if (missing.length) {
    return Response.json({ error: `Add your ${missing.join(" and ")} API key in step 1 first.` }, { status: 401 });
  }

  return streamGraph(() => buildGraph(keys), input);
}
