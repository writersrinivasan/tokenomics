import { buildAdvisorGraph } from "@/lib/advisor";
import { keysFromRequest, providersFor } from "@/lib/providers";
import { streamGraph } from "@/lib/stream";

// 🧭 Tool advisor: describe a situation, get the best-fit token-optimisation tools.
export async function POST(req: Request) {
  const keys = keysFromRequest(req);
  const body = await req.json();
  const input = {
    situation: String(body.situation ?? "").slice(0, 4000),
    smallModel: String(body.smallModel || "groq:llama-3.1-8b-instant"),
    strongModel: String(body.strongModel || "groq:llama-3.3-70b-versatile"),
  };
  if (!input.situation.trim()) return Response.json({ error: "Describe your situation first." }, { status: 400 });
  const missing = providersFor([input.smallModel, input.strongModel]).filter((p) => !keys[p]);
  if (missing.length) {
    return Response.json({ error: `Add your ${missing.join(" and ")} API key in step 1 first.` }, { status: 401 });
  }
  return streamGraph(() => buildAdvisorGraph(keys), input);
}
