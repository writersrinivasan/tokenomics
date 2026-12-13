// ElevenLabs voice-over for the 📡 Live prompt journey.
// The key is ELEVENLABS_API_KEY, which Next.js loads from .env (gitignored) into process.env on the
// server. It never reaches the browser; the page only gets audio back.
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

const MODEL = "eleven_v4"; // highest quality, emotional range, audio tags
const SARAH = "EXAVITQu4vr4xnSDxMaL"; // premade female voice, works on every plan

// Eleven v4 takes emotion from audio tags in the text (it has no style/speed settings).
const TAG: Record<string, string> = {
  calm: "",
  curious: "[curious] ",
  surprised: "[surprised] ",
  concerned: "[serious] ",
  delighted: "[excited] ",
};

const client = () => (process.env.ELEVENLABS_API_KEY ? new ElevenLabsClient() : null);

/** Is ElevenLabs set up, and which premade voices can it use? */
export async function GET() {
  const c = client();
  if (!c) return Response.json({ ok: false });
  try {
    const res = await c.voices.search({ category: "premade", pageSize: 100 });
    const voices = res.voices
      .map((v) => ({ id: v.voiceId, name: v.name ?? v.voiceId, gender: v.labels?.gender ?? "", accent: v.labels?.accent ?? "", desc: v.labels?.description ?? v.labels?.descriptive ?? "" }))
      .sort((a, b) => Number(b.gender === "female") - Number(a.gender === "female") || a.name.localeCompare(b.name));
    return Response.json({ ok: true, voices });
  } catch {
    // Listing failed (e.g. key scope); speaking can still work with the default voice.
    return Response.json({ ok: true, voices: [{ id: SARAH, name: "Sarah", gender: "female", accent: "american", desc: "soft" }] });
  }
}

export async function POST(req: Request) {
  const c = client();
  if (!c) return Response.json({ error: "ElevenLabs is not set up: run `npx -y @elevenlabs/cli@latest onboard init` in the project folder." }, { status: 401 });
  const { text, mood, voiceId, previousText, nextText } = (await req.json().catch(() => ({}))) as {
    text?: string; mood?: string; voiceId?: string; previousText?: string; nextText?: string;
  };
  if (!text) return Response.json({ error: "Missing text" }, { status: 400 });

  try {
    const audio = await c.textToSpeech.convert(/^[A-Za-z0-9]{10,40}$/.test(voiceId ?? "") ? voiceId! : SARAH, {
      text: `${TAG[mood ?? "calm"] ?? ""}${text}`.slice(0, 1500),
      modelId: MODEL,
      outputFormat: "mp3_44100_128",
      // Expressive, conversational delivery.
      voiceSettings: { stability: 0.4, similarityBoost: 0.75 },
      applyTextNormalization: "on",
      // Request stitching: smoother tone from one stage to the next.
      previousText: previousText?.slice(0, 500),
      nextText: nextText?.slice(0, 500),
    });
    return new Response(audio, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode ?? 502;
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ error: message.slice(0, 300) }, { status });
  }
}
