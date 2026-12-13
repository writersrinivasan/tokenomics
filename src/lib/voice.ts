"use client";

// Voice-over engine for the 📡 Live prompt journey.
// Three engines:
//  • browser — the Web Speech API (free, offline). Prosody is shaped per sentence by mood.
//  • neural  — OpenAI text-to-speech via /api/tts with the user's own key (BYOK). Takes a
//              tone instruction, so it can sound surprised, concerned or delighted.
//  • eleven  — ElevenLabs eleven_v4 via /api/voice/eleven; the key stays on the server (.env).
//              Emotion comes from audio tags such as [excited] and [surprised].
//  Both cloud engines fall back to the browser voice on any error.
import type { JStep, Mood } from "./journey";

export type Engine = "browser" | "neural" | "eleven";
export type VoiceOpts = {
  engine: Engine;
  browserVoice?: SpeechSynthesisVoice;
  neuralVoice: string;
  elevenVoice?: string;
  /** 1 = normal presenter pace. */
  pace: number;
  openaiKey?: string;
  onFallback?: (why: string) => void;
};

export const NEURAL_VOICES = [
  ["marin", "Marin — OpenAI's recommended, natural"],
  ["coral", "Coral — warm, bright"],
  ["nova", "Nova — friendly, clear"],
  ["shimmer", "Shimmer — soft, calm"],
  ["sage", "Sage — gentle, measured"],
] as const;

// Voices that ship with macOS, Windows, Chrome and Edge and sound female, best first.
const FEMALE = [
  /Ava \((Premium|Enhanced)\)/, /Zoe \((Premium|Enhanced)\)/, /Samantha \((Premium|Enhanced)\)/, /Allison \((Premium|Enhanced)\)/,
  /Microsoft (Ava|Emma|Jenny|Aria|Libby|Sonia|Natasha|Neerja).*(Natural|Online)/,
  /Google UK English Female/, /Google US English/, /Samantha/, /Microsoft (Zira|Hazel|Susan|Heera)/,
  /\b(Ava|Zoe|Allison|Susan|Karen|Moira|Tessa|Serena|Victoria|Fiona|Veena|Kate|Nicky)\b/,
];
export const isFemale = (v: SpeechSynthesisVoice) => FEMALE.some((re) => re.test(v.name));

/** English voices, best female voices first. */
export function rankVoices(all: SpeechSynthesisVoice[]) {
  const en = all.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const score = (v: SpeechSynthesisVoice) => {
    const i = FEMALE.findIndex((re) => re.test(v.name));
    return i < 0 ? 100 : i;
  };
  return en.sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
}

/** Clean text so a speech engine reads it naturally. */
export function speakable(text: string) {
  return text
    .replace(/[\p{Extended_Pictographic}️‍]/gu, "")
    .replace(/(\d+)\/(\d+)/g, "$1 of $2")
    .replace(/→/g, " to ")
    .replace(/~/g, "about ")
    .replace(/(\d)×/g, "$1 times")
    .replace(/×/g, " times ")
    .replace(/#(\d)/g, "number $1")
    .replace(/\.ts\b/g, " dot T S")
    .replace(/\bAGENTS\.md\b/g, "AGENTS file")
    .replace(/\.md\b/g, " dot M D")
    .replace(/\bRAG\b/g, "rag")
    .replace(/[“”"`]/g, "")
    .replace(/\s*—\s*/g, ", ")
    .replace(/:\s*\+\s*/g, ": adding ")
    .replace(/\s\+\s/g, " and ")
    .replace(/([?!.]),/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** What the voice says for a stage: the human script if there is one, else the on-screen text. */
export const lineFor = (s: JStep) => speakable(s.say ?? `${s.title}. ${s.detail}`);

// ── Browser prosody: pitch and pace per mood, nudged per sentence ──
const PROSODY: Record<Mood, { pitch: number; rate: number }> = {
  calm: { pitch: 1.05, rate: 1.0 },
  curious: { pitch: 1.12, rate: 1.0 },
  surprised: { pitch: 1.22, rate: 1.04 },
  concerned: { pitch: 0.94, rate: 0.93 },
  delighted: { pitch: 1.18, rate: 1.06 },
};

// ── Neural tone instructions ──
const BASE =
  "You are a warm, expressive female workshop presenter speaking live to a room of software engineers. " +
  "Speak like a real person telling a story, not a narrator: natural rhythm, varied intonation, tiny pauses at commas, " +
  "a slightly brisk, energetic pace, and real emotion. Emphasise the numbers. Never sound robotic or monotone.";
const TONE: Record<Mood, string> = {
  calm: "Tone: friendly, relaxed and clear, like explaining to a colleague.",
  curious: "Tone: curious and inviting, as if leading the audience into a mystery.",
  surprised: "Tone: genuinely surprised, almost amazed; let the big numbers land.",
  concerned: "Tone: concerned and a little dramatic, as if pointing at money being wasted; slow down on the numbers.",
  delighted: "Tone: delighted and upbeat, with a smile in your voice, celebrating the saving.",
};

const audioCache = new Map<string, Promise<string>>();
let cancelCurrent: (() => void) | null = null;

export function stopSpeaking() {
  cancelCurrent?.();
  cancelCurrent = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

const cloud = (o: VoiceOpts) => o.engine === "eleven" || (o.engine === "neural" && !!o.openaiKey);

function cloudUrl(text: string, mood: Mood, o: VoiceOpts) {
  const key = `${o.engine}|${o.engine === "eleven" ? o.elevenVoice : o.neuralVoice}|${mood}|${text}`;
  let p = audioCache.get(key);
  if (!p) {
    const req =
      o.engine === "eleven"
        ? fetch("/api/voice/eleven", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ text, mood, voiceId: o.elevenVoice }),
          })
        : fetch("/api/tts", {
            method: "POST",
            headers: { "content-type": "application/json", "x-openai-key": o.openaiKey ?? "" },
            body: JSON.stringify({ text, voice: o.neuralVoice, instructions: `${BASE} ${TONE[mood]}` }),
          });
    p = req.then(async (r) => {
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `TTS failed (${r.status})`);
      return URL.createObjectURL(await r.blob());
    });
    p.catch(() => audioCache.delete(key));
    audioCache.set(key, p);
  }
  return p;
}

/** Fetch the next line's audio ahead of time so there is no gap. */
export function prefetch(text: string, mood: Mood, o: VoiceOpts) {
  if (cloud(o)) cloudUrl(text, mood, o).catch(() => {});
}

function speakBrowser(text: string, mood: Mood, o: VoiceOpts, done: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return done();
  const synth = window.speechSynthesis;
  synth.cancel();
  // One utterance per sentence, so pitch can rise on questions and exclamations.
  const sentences = text.match(/[^.!?]+[.!?]*/g)?.map((x) => x.trim()).filter(Boolean) ?? [text];
  const base = PROSODY[mood];
  let left = sentences.length;
  let finished = false;
  const finish = () => {
    if (!finished) {
      finished = true;
      done();
    }
  };
  sentences.forEach((s, i) => {
    const u = new SpeechSynthesisUtterance(s);
    if (o.browserVoice) u.voice = o.browserVoice;
    const lift = s.endsWith("!") ? 0.1 : s.endsWith("?") ? 0.08 : i === 0 ? 0.03 : 0;
    u.pitch = Math.min(2, base.pitch + lift);
    u.rate = Math.min(2, 1.12 * base.rate * o.pace * (s.split(" ").length <= 3 ? 0.92 : 1));
    u.onend = () => {
      if (--left === 0) finish();
    };
    u.onerror = finish;
    synth.speak(u);
  });
  const words = text.split(/\s+/).length;
  const guard = setTimeout(finish, Math.max(6000, (words * 600) / o.pace));
  cancelCurrent = () => {
    clearTimeout(guard);
    finished = true;
    synth.cancel();
  };
}

/** Speak a line. `done` fires once when it finishes, fails or is cut off by the safety timer. */
export function speak(text: string, mood: Mood, o: VoiceOpts, done: () => void) {
  stopSpeaking();
  if (!cloud(o)) return speakBrowser(text, mood, o, done);
  let cancelled = false;
  let audio: HTMLAudioElement | null = null;
  cancelCurrent = () => {
    cancelled = true;
    audio?.pause();
  };
  cloudUrl(text, mood, o)
    .then((url) => {
      if (cancelled) return;
      audio = new Audio(url);
      // Eleven v4 has no speed setting, so pace is applied on playback (pitch is preserved).
      audio.playbackRate = Math.min(1.6, (o.engine === "eleven" ? 1.05 : 1.08) * o.pace);
      audio.onended = () => !cancelled && done();
      audio.onerror = () => !cancelled && speakBrowser(text, mood, o, done);
      return audio.play();
    })
    .catch((e: unknown) => {
      if (cancelled) return;
      o.onFallback?.(e instanceof Error ? e.message : String(e));
      speakBrowser(text, mood, o, done);
    });
}
