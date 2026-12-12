import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { KEY_HEADER, type Provider } from "@/lib/providers";

// Checks one provider key and returns the chat models it can use.
// GET /api/models?provider=groq|openai|anthropic  (key in the matching x-*-key header)
export async function GET(req: Request) {
  const provider = new URL(req.url).searchParams.get("provider") as Provider | null;
  if (!provider || !(provider in KEY_HEADER)) {
    return Response.json({ error: "Unknown provider" }, { status: 400 });
  }
  const apiKey = req.headers.get(KEY_HEADER[provider])?.trim();
  if (!apiKey) return Response.json({ error: "Missing key" }, { status: 401 });

  try {
    let models: string[] = [];
    if (provider === "groq") {
      const res = await fetch("https://api.groq.com/openai/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: "no-store",
      });
      if (!res.ok) return Response.json({ error: `Groq rejected the key (${res.status})` }, { status: res.status });
      const data = (await res.json()) as { data: { id: string; active?: boolean }[] };
      models = data.data
        .filter((m) => m.active !== false && !/whisper|tts|guard|playai|orpheus/i.test(m.id))
        .map((m) => m.id);
    } else if (provider === "openai") {
      const client = new OpenAI({ apiKey });
      for await (const m of client.models.list()) {
        if (/^(gpt|o\d|chatgpt)/.test(m.id) && !/audio|realtime|tts|transcribe|image|search|embedding|moderation/i.test(m.id)) {
          models.push(m.id);
        }
      }
    } else {
      const client = new Anthropic({ apiKey });
      for await (const m of client.models.list()) models.push(m.id);
    }
    return Response.json({ models: models.sort() });
  } catch (err) {
    const status = (err as { status?: number }).status ?? 502;
    const label = provider === "openai" ? "OpenAI" : "Anthropic";
    return Response.json({ error: `${label} rejected the key (${status})` }, { status });
  }
}
