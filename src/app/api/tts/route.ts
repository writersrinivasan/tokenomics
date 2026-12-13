// Text-to-speech proxy for the 📡 Live prompt journey voice-over (BYOK).
// The OpenAI key arrives in the x-openai-key header, is used for this one call, and is never stored or logged.
// Note: OpenAI has deprecated gpt-4o-mini-tts (shutdown 6 Jan 2027). The page falls back to the browser voice on any error.
const VOICES = new Set(["marin", "cedar", "coral", "nova", "shimmer", "sage", "alloy", "ash", "ballad", "echo", "fable", "onyx", "verse"]);

export async function POST(req: Request) {
  const apiKey = req.headers.get("x-openai-key");
  if (!apiKey) return Response.json({ error: "Add an OpenAI key (🔑 Keys) to use the neural voice." }, { status: 401 });
  const { text, voice, instructions } = (await req.json().catch(() => ({}))) as { text?: string; voice?: string; instructions?: string };
  if (!text) return Response.json({ error: "Missing text" }, { status: 400 });

  try {
    const res = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini-tts",
        voice: VOICES.has(voice ?? "") ? voice : "marin",
        input: text.slice(0, 4000),
        instructions: (instructions ?? "").slice(0, 4000),
        response_format: "mp3",
      }),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      const msg = String(detail?.error?.message ?? `OpenAI TTS error ${res.status}`).replace(/sk-[A-Za-z0-9_-]+/g, "sk-***");
      return Response.json({ error: msg }, { status: res.status });
    }
    return new Response(res.body, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ error: message.replace(/sk-[A-Za-z0-9_-]+/g, "sk-***") }, { status: 502 });
  }
}
