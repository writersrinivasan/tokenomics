"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buildScript, costOf, type JStep, type Mode, type NodeId, type ScenarioId } from "@/lib/journey";

// ─── Map layout (percent of the stage) ───
const NODES: Record<NodeId, { x: number; y: number; label: string; emoji: string; side?: boolean }> = {
  you: { x: 5, y: 50, label: "You", emoji: "🧑‍💻" },
  client: { x: 21, y: 50, label: "Copilot / your app", emoji: "🖥️" },
  net: { x: 37, y: 50, label: "Internet", emoji: "🌐" },
  gateway: { x: 51, y: 50, label: "API gateway", emoji: "🚪" },
  cache: { x: 64, y: 24, label: "Prompt cache", emoji: "♻️" },
  tokenizer: { x: 64, y: 76, label: "Tokenizer", emoji: "✂️" },
  gpu: { x: 80, y: 50, label: "GPU · the model", emoji: "🧠" },
  answer: { x: 95, y: 50, label: "Response", emoji: "💬" },
  terminal: { x: 9, y: 88, label: "Terminal", emoji: "💻", side: true },
  files: { x: 23, y: 88, label: "Files", emoji: "📁", side: true },
  db: { x: 37, y: 88, label: "Your database", emoji: "🗄️", side: true },
  mcp: { x: 9, y: 12, label: "MCP server", emoji: "🔌", side: true },
  vectordb: { x: 23, y: 12, label: "Vector DB (RAG)", emoji: "🗂️", side: true },
  local: { x: 37, y: 12, label: "Local NLP / cache", emoji: "🧩", side: true },
};
const MAIN: [NodeId, NodeId][] = [["you", "client"], ["client", "net"], ["net", "gateway"], ["gateway", "cache"], ["gateway", "tokenizer"], ["cache", "gpu"], ["tokenizer", "gpu"], ["gpu", "answer"]];
const SIDE: NodeId[] = ["terminal", "files", "db", "mcp", "vectordb", "local"];

const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
/** Presenter pace: every stage stays on screen long enough to read it aloud (~3 words/s). */
const animMs = (s: JStep) => Math.max(Math.min(4200, Math.max(650, s.secs * 900)), 3000, words(`${s.title} ${s.detail}`) * 300);

/** Turn a stage's on-screen text into something a speech engine reads naturally. */
function narration(s: JStep) {
  return `${s.title}. ${s.detail}`
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
    .replace(/(\d+)\/(\d+)/g, "$1 of $2")
    .replace(/→/g, " to ")
    .replace(/~/g, "about ")
    .replace(/(\d)×/g, "$1 times")
    .replace(/×/g, " times ")
    .replace(/#(\d)/g, "number $1")
    .replace(/\.ts\b/g, " dot T S")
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
const speechOK = () => typeof window !== "undefined" && "speechSynthesis" in window;
const HIST = 140;
/** Deterministic 0..1 jitter so the meters look alive without impure Math.random(). */
const wobble = (k: number) => {
  const x = Math.sin((k + 1) * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

type Totals = { full: number; cached: number; out: number; secs: number };
type Sim = { idx: number; t: number; base: Totals; ctx0: number; stream0: string; log: string[]; samples: { ctx: number[]; tps: number[]; gpu: number[]; cost: number[] }; done: boolean };
type Run = { key: string; scenario: ScenarioId; mode: Mode; model: string; cost: number; full: number; cached: number; out: number; secs: number; rounds: number; perDay: number; perDayLabel: string };

const fresh = (firstLog: string): Sim => ({ idx: 0, t: 0, base: { full: 0, cached: 0, out: 0, secs: 0 }, ctx0: 0, stream0: "", log: [firstLog], samples: { ctx: [], tps: [], gpu: [], cost: [] }, done: false });
const fmt$ = (v: number) => (v < 0.01 ? `$${v.toFixed(5)}` : `$${v.toFixed(4)}`);
const n = (v: number) => Math.round(v).toLocaleString("en-US");
const stamp = (secs: number) => `${String(Math.floor(secs / 60)).padStart(2, "0")}:${(secs % 60).toFixed(2).padStart(5, "0")}`;

export default function PromptJourney() {
  const [scenario, setScenario] = useState<ScenarioId>("coding");
  const [mode, setMode] = useState<Mode>("unopt");
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const script = useMemo(() => buildScript(scenario, mode), [scenario, mode]);
  const steps = script.steps;
  const [sim, setSim] = useState<Sim>(() => fresh(`[00:00.00] ${steps[0].log}`));
  const [runs, setRuns] = useState<Run[]>([]);
  const logRef = useRef<HTMLDivElement>(null);
  const [voiceOn, setVoiceOn] = useState(true);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceName, setVoiceName] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const speakingRef = useRef(false); // read inside the animation interval
  const spokenRef = useRef<string | null>(null);
  const manualRef = useRef(false);
  const speechId = useRef(0);

  function stopVoice() {
    speechId.current++;
    if (speechOK()) window.speechSynthesis.cancel();
    speakingRef.current = false;
    setSpeaking(false);
  }

  function say(text: string) {
    if (!speechOK()) return;
    const id = ++speechId.current;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = voices.find((x) => x.name === voiceName);
    if (v) u.voice = v;
    u.rate = speed <= 0.5 ? 0.85 : speed >= 4 ? 1.5 : speed >= 2 ? 1.25 : 1;
    const release = () => {
      if (id !== speechId.current) return;
      setSpeaking(false);
      // A short breath before the next stage.
      setTimeout(() => { if (id === speechId.current) speakingRef.current = false; }, 700);
    };
    u.onend = release;
    u.onerror = release;
    speakingRef.current = true;
    setSpeaking(true);
    window.speechSynthesis.speak(u);
    // Safety net: some engines never fire onend.
    setTimeout(release, Math.max(8000, words(text) * 650) / u.rate);
  }

  // Load the browser's voices (they arrive asynchronously in Chrome).
  useEffect(() => {
    if (!speechOK()) return;
    const load = () => {
      const en = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
      setVoices(en);
      setVoiceName((cur) => cur || (en.find((v) => /Google US English|Samantha|Microsoft (Aria|Jenny)|Daniel/.test(v.name)) ?? en.find((v) => v.default) ?? en[0])?.name || "");
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", load);
      window.speechSynthesis.cancel();
    };
  }, []);

  function reset(sc = scenario, m = mode) {
    const s = buildScript(sc, m);
    setSim(fresh(`[00:00.00] ${s.steps[0].log}`));
    setPlaying(false);
    stopVoice();
    spokenRef.current = null;
  }

  // Advance the simulation by dt milliseconds of animation time.
  function advance(s: Sim, dt: number, hold = false): Sim {
    if (s.done) return s;
    const step = steps[s.idx];
    const dur = animMs(step);
    const t = s.t + dt;
    const p = Math.min(1, t / dur);
    const live = live$(s, step, p);
    const samples = {
      ctx: [...s.samples.ctx, live.ctx].slice(-HIST),
      tps: [...s.samples.tps, step.tps ? step.tps * (0.85 + wobble(s.samples.tps.length) * 0.3) : 0].slice(-HIST),
      gpu: [...s.samples.gpu, step.gpu ? Math.min(100, step.gpu * (0.9 + wobble(s.samples.gpu.length + 7) * 0.15)) : 3 + wobble(s.samples.gpu.length + 3) * 4].slice(-HIST),
      cost: [...s.samples.cost, live.cost].slice(-HIST),
    };
    if (p < 1) return { ...s, t, samples };
    // Voice-over still talking: stay on this stage until it finishes.
    if (hold) return { ...s, t: dur, samples };
    const base = { full: s.base.full + (step.full ?? 0), cached: s.base.cached + (step.cached ?? 0), out: s.base.out + (step.out ?? 0), secs: s.base.secs + step.secs };
    const nextIdx = s.idx + 1;
    const done = nextIdx >= steps.length;
    const log = done ? s.log : [...s.log, `[${stamp(base.secs)}] ${steps[nextIdx].log}`].slice(-60);
    return { idx: done ? s.idx : nextIdx, t: done ? dur : 0, base, ctx0: step.ctx ?? s.ctx0, stream0: s.stream0 + (step.stream ?? ""), log, samples, done };
  }

  function live$(s: Sim, step: JStep, p: number) {
    const full = s.base.full + (step.full ?? 0) * p;
    const cached = s.base.cached + (step.cached ?? 0) * p;
    const out = s.base.out + (step.out ?? 0) * p;
    const ctx = step.ctx != null ? s.ctx0 + (step.ctx - s.ctx0) * p : s.ctx0;
    return { full, cached, out, ctx, secs: s.base.secs + step.secs * p, cost: costOf(script.price, full, cached, out) };
  }

  // Optional deep link for presenting: /journey?scenario=support&mode=opt&autoplay=1
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const sc = q.get("scenario") === "support" ? "support" : "coding";
    const m = q.get("mode") === "opt" ? "opt" : "unopt";
    /* eslint-disable react-hooks/set-state-in-effect -- read the URL once on load */
    if (sc !== scenario || m !== mode) {
      setScenario(sc);
      setMode(m);
      setSim(fresh(`[00:00.00] ${buildScript(sc, m).steps[0].log}`));
    }
    if (q.get("autoplay") === "1") setPlaying(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setSim((s) => advance(s, 80 * speed, speakingRef.current)), 80);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, speed, script]);

  // Voice-over: read each stage aloud as it starts.
  const stageKey = `${scenario}-${mode}-${sim.idx}`;
  const begun = sim.idx > 0 || sim.t > 0;
  useEffect(() => {
    if (!voiceOn || !begun || sim.done) return;
    if (!playing && !manualRef.current) return;
    manualRef.current = false;
    if (spokenRef.current === stageKey) return;
    spokenRef.current = stageKey;
    say(narration(steps[sim.idx]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageKey, playing, voiceOn, begun]);

  // Record the finished run once.
  useEffect(() => {
    if (!sim.done) return;
    /* eslint-disable react-hooks/set-state-in-effect -- the run just finished; stop and record it */
    setPlaying(false);
    const key = `${scenario}-${mode}`;
    const rounds = Math.max(...steps.map((s) => s.round ?? 0));
    const cost = costOf(script.price, sim.base.full, sim.base.cached, sim.base.out);
    setRuns((rs) => [
      { key, scenario, mode, model: script.price.model, cost, ...sim.base, rounds, perDay: script.perDay, perDayLabel: script.perDayLabel },
      ...rs.filter((r) => r.key !== key),
    ]);
    if (voiceOn) {
      const other = runs.find((r) => r.scenario === scenario && r.mode !== mode);
      const dollars = (v: number) => (v >= 1 ? `${v.toFixed(2)} dollars` : `${(v * 100).toFixed(v < 0.01 ? 3 : 2)} cents`);
      let text = `Done. This one answer cost ${dollars(cost)}. At ${script.perDayLabel.replace("/day", " a day")}, that is ${dollars(cost * script.perDay)} a day.`;
      if (other) {
        const [hi, lo] = mode === "opt" ? [other.cost, cost] : [cost, other.cost];
        text += ` Same task: the optimised run is ${Math.round(hi / lo)} times cheaper.`;
      } else text += mode === "unopt" ? " Now switch to Optimised and send the same prompt again." : " Now run the Unoptimised version to compare.";
      spokenRef.current = `${key}-done`;
      say(text);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sim.done]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [sim.log.length]);

  const step = steps[sim.idx];
  const p = sim.done ? 1 : Math.min(1, sim.t / animMs(step));
  const live = live$(sim, step, sim.done ? 0 : p);
  const shown = sim.done ? { ...sim.base, ctx: sim.ctx0, cost: costOf(script.price, sim.base.full, sim.base.cached, sim.base.out) } : live;
  const stream = sim.stream0 + (step.stream && !sim.done ? step.stream.slice(0, Math.round(step.stream.length * p)) : "");
  const visited = new Set(steps.slice(0, sim.idx + 1).map((s) => s.node));
  const pos = NODES[step.node];
  const started = sim.idx > 0 || sim.t > 0;
  const pair = runs.filter((r) => r.scenario === scenario);
  const unopt = pair.find((r) => r.mode === "unopt");
  const opt = pair.find((r) => r.mode === "opt");

  return (
    <div className="space-y-4">
      {/* CONTROLS */}
      <section className="glass sticky top-2 z-30 flex flex-wrap items-center gap-3 bg-slate-950/80 p-3 backdrop-blur-md">
        <Seg
          value={scenario}
          options={[["coding", "🛠️ Copilot fixes a failing test"], ["support", "⚙️ Your support bot answers"]]}
          onChange={(v) => { setScenario(v as ScenarioId); reset(v as ScenarioId, mode); }}
        />
        <Seg
          value={mode}
          options={[["unopt", "⬜ Unoptimised"], ["opt", "✨ Optimised"]]}
          onChange={(v) => { setMode(v as Mode); reset(scenario, v as Mode); }}
          hot
        />
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => {
              if (sim.done) return reset();
              if (playing) { stopVoice(); spokenRef.current = null; } // resume re-reads this stage
              setPlaying(!playing);
            }} className="rounded-xl bg-gradient-to-r from-violet-500 via-pink-500 to-orange-400 px-4 py-2 text-sm font-black shadow-lg shadow-pink-500/30">
            {sim.done ? "↺ Replay" : playing ? "⏸ Pause" : started ? "▶ Resume" : "▶ Send the prompt"}
          </button>
          <button
            onClick={() => { setPlaying(false); stopVoice(); manualRef.current = true; setSim((s) => advance(s, animMs(steps[s.idx]) - s.t)); }}
            disabled={sim.done}
            className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20 disabled:opacity-40"
            title="Advance one stage — handy while explaining"
          >
            ⏭ Next stage
          </button>
          <button onClick={() => reset()} className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20">↺</button>
          <Seg value={String(speed)} options={[["0.5", "🐢 0.5×"], ["1", "1×"], ["2", "2×"], ["4", "4×"]]} onChange={(v) => setSpeed(Number(v))} />
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 border-t border-white/10 pt-2 text-xs">
          <button
            onClick={() => { if (voiceOn) stopVoice(); spokenRef.current = null; setVoiceOn(!voiceOn); }}
            className={`rounded-xl px-3 py-1.5 font-bold ${voiceOn ? "bg-emerald-500/30 text-emerald-100" : "bg-white/10 text-white/60"}`}
            title="The browser reads each stage aloud; the animation waits for it"
          >
            {voiceOn ? "🔊 Voice-over on" : "🔇 Voice-over off"}
          </button>
          {voiceOn && voices.length > 1 && (
            <select value={voiceName} onChange={(e) => setVoiceName(e.target.value)} className="max-w-[16rem] rounded-lg bg-black/40 px-2 py-1.5 text-xs">
              {voices.map((v) => (
                <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
              ))}
            </select>
          )}
          <span className="text-white/55">
            {voiceOn
              ? "Each stage is read aloud and the animation waits for the voice. Turn your speakers up. ⏭ Next stage reads the next one."
              : "Presenter pace: each stage stays up long enough to read. Use 2× or 4× to go faster."}
          </span>
          {voiceOn && !voices.length && <span className="text-amber-200">No speech voices found in this browser — try Chrome or Edge.</span>}
        </div>
      </section>

      {/* NOW HAPPENING */}
      <section className={`glass p-4 transition ${step.waste && started ? "ring-2 ring-rose-400/70" : ""}`}>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-4xl">{NODES[step.node].emoji}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wide text-white/55">
              Stage {sim.idx + 1} of {steps.length} {step.round ? `· round trip ${step.round}` : ""} · {NODES[step.node].label}
            </p>
            <p className="text-xl font-black">{started || sim.done ? step.title : "Press ▶ Send the prompt"}</p>
            <p className="text-sm text-white/80">{started || sim.done ? step.detail : `Scenario: “${script.prompt}” — model: ${script.price.model}.`}</p>
          </div>
          {speaking && <span className="animate-pulse rounded-full bg-emerald-500/25 px-3 py-1 text-xs font-black text-emerald-100">🔊 speaking…</span>}
          {step.waste && started && <span className="rounded-full bg-rose-500/30 px-3 py-1 text-xs font-black text-rose-100">💸 avoidable spend</span>}
        </div>
        <div className="mt-3 h-1.5 rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-pink-500" style={{ width: `${((sim.idx + p) / steps.length) * 100}%` }} />
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        {/* MAP */}
        <section className="glass relative h-[430px] overflow-hidden p-0">
          <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(rgba(255,255,255,0.15)_1px,transparent_1px)] [background-size:22px_22px]" />
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            {MAIN.map(([a, b]) => {
              const active = step.node === b && visited.has(a);
              return (
                <line key={a + b} x1={NODES[a].x} y1={NODES[a].y} x2={NODES[b].x} y2={NODES[b].y} stroke={active ? "#f472b6" : "rgba(255,255,255,0.25)"} strokeWidth={active ? 0.7 : 0.35} strokeDasharray={active ? "1.5 1" : undefined} vectorEffect="non-scaling-stroke" className={active ? "journey-flow" : ""} />
              );
            })}
            {SIDE.map((s) => (
              <line key={s} x1={NODES.client.x} y1={NODES.client.y} x2={NODES[s].x} y2={NODES[s].y} stroke={step.node === s ? "#22d3ee" : "rgba(255,255,255,0.12)"} strokeWidth={step.node === s ? 0.7 : 0.3} strokeDasharray="1 1.2" vectorEffect="non-scaling-stroke" className={step.node === s ? "journey-flow" : ""} />
            ))}
          </svg>
          <p className="absolute left-3 top-2 text-[10px] font-bold uppercase tracking-wide text-white/40">Where the agent goes to search ↑</p>
          <p className="absolute bottom-2 left-3 text-[10px] font-bold uppercase tracking-wide text-white/40">Tools it runs on your side ↓</p>
          <p className="absolute right-3 top-2 text-[10px] font-bold uppercase tracking-wide text-white/40">Provider data centre →</p>
          <div className="absolute bottom-[6%] right-[2%] top-[8%] left-[46%] rounded-3xl border border-dashed border-white/15" />

          {(Object.keys(NODES) as NodeId[]).map((id) => {
            const nd = NODES[id];
            const active = step.node === id && (started || sim.done);
            const seen = visited.has(id) && started;
            return (
              <div key={id} className="absolute -translate-x-1/2 -translate-y-1/2 text-center" style={{ left: `${nd.x}%`, top: `${nd.y}%` }}>
                <div
                  className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-2xl transition-all duration-300 ${
                    active ? `scale-125 ${step.waste ? "bg-rose-500/80 shadow-[0_0_30px_rgba(244,63,94,0.8)]" : "bg-gradient-to-br from-pink-500 to-orange-400 shadow-[0_0_30px_rgba(236,72,153,0.8)]"}` : seen ? "bg-white/20 ring-1 ring-white/40" : nd.side ? "bg-black/40 ring-1 ring-white/10 opacity-60" : "bg-black/40 ring-1 ring-white/15"
                  }`}
                >
                  {nd.emoji}
                </div>
                <p className={`mt-1 whitespace-nowrap text-[10px] font-bold ${active ? "text-yellow-200" : "text-white/60"}`}>{nd.label}</p>
              </div>
            );
          })}

          {/* the packet */}
          {(started || sim.done) && (
            <div className="pointer-events-none absolute z-10 -translate-x-1/2 transition-all duration-500 ease-out" style={{ left: `${pos.x}%`, top: `calc(${pos.y}% - 58px)` }}>
              <div className="whitespace-nowrap rounded-full bg-yellow-300 px-2.5 py-1 font-mono text-[11px] font-black text-black shadow-[0_0_18px_rgba(253,224,71,0.8)]">
                📦 {n(shown.ctx)} tok
              </div>
            </div>
          )}

          {/* GPU internals */}
          {step.node === "gpu" && !sim.done && (
            <div className="absolute right-[2%] top-[66%] w-48 rounded-xl bg-black/60 p-2 text-[10px] ring-1 ring-white/15">
              <p className="font-bold">{step.stream ? "🔁 decode: 1 token per pass" : step.full ? "⚡ prefill: all tokens in parallel" : "🔀 routing"}</p>
              <div className="mt-1 grid grid-cols-12 gap-0.5">
                {Array.from({ length: 36 }, (_, i) => (
                  <span key={i} className={`h-1.5 rounded-sm ${step.stream ? (i < Math.round(p * 36) ? "bg-pink-400" : "bg-white/10") : "animate-pulse bg-cyan-400"}`} />
                ))}
              </div>
            </div>
          )}
        </section>

        {/* METERS */}
        <section className="space-y-3">
          <Meter title="📦 Tokens in flight (request size)" value={n(shown.ctx)} series={sim.samples.ctx} color="#facc15" />
          <Meter title="⚡ Throughput (tokens / sec)" value={n(sim.samples.tps.at(-1) ?? 0)} series={sim.samples.tps} color="#22d3ee" />
          <Meter title="🧠 GPU load" value={`${Math.round(sim.samples.gpu.at(-1) ?? 0)}%`} series={sim.samples.gpu} color="#f472b6" max={100} />
          <Meter title={`💵 Cost so far · ${script.price.model}`} value={fmt$(shown.cost)} series={sim.samples.cost} color="#34d399" />
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        {/* COUNTERS + RESPONSE */}
        <section className="glass space-y-3 p-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Counter label="Input · full price" value={n(shown.full)} tone="bg-orange-500/25" />
            <Counter label="Input · from cache" value={n(shown.cached)} tone="bg-emerald-500/25" />
            <Counter label="Output tokens" value={n(shown.out)} tone="bg-pink-500/25" />
            <Counter label="Time (simulated)" value={`${shown.secs.toFixed(1)}s`} tone="bg-black/30" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-white/55">💬 What streams back to the user</p>
            <div className="mt-1 min-h-24 rounded-xl bg-black/40 p-3 font-mono text-xs leading-relaxed text-emerald-100">
              {stream || <span className="text-white/35">Nothing yet — the user is waiting…</span>}
              {!sim.done && step.stream && <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-emerald-300 align-middle" />}
            </div>
          </div>
        </section>

        {/* LOG */}
        <section className="glass p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-white/55">🖥️ Live event log</p>
          <div ref={logRef} className="mt-1 h-52 overflow-auto rounded-xl bg-black/70 p-3 font-mono text-[11px] leading-5 text-lime-200">
            {sim.log.map((l, i) => (
              <div key={i} className={i === sim.log.length - 1 && !sim.done ? "text-yellow-200" : ""}>{l}</div>
            ))}
            {sim.done && <div className="text-pink-200">[{stamp(sim.base.secs)}] BILL     {n(sim.base.full)} full + {n(sim.base.cached)} cached + {n(sim.base.out)} out = {fmt$(shown.cost)}</div>}
          </div>
        </section>
      </div>

      {/* RESULT / COMPARISON */}
      <section className="glass p-5">
        <h2 className="text-lg font-black">🏁 Same task, two ways — the bill</h2>
        {pair.length === 0 && <p className="mt-1 text-sm text-white/65">Run ⬜ Unoptimised first, then ✨ Optimised. The comparison appears here.</p>}
        {pair.length > 0 && (
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {[unopt, opt].map((r, i) => (
              <div key={i} className={`rounded-2xl p-4 ${i === 0 ? "bg-white/10" : "bg-gradient-to-br from-pink-500/25 to-orange-400/25"}`}>
                <p className="text-xs font-bold uppercase tracking-wide text-white/60">{i === 0 ? "⬜ Unoptimised" : "✨ Optimised"}</p>
                {r ? (
                  <>
                    <p className="font-mono text-3xl font-black">{fmt$(r.cost)}</p>
                    <p className="text-xs text-white/70">
                      {r.model} · {r.rounds} round trips · {n(r.full + r.cached)} input ({n(r.cached)} cached) · {n(r.out)} output · {r.secs.toFixed(1)}s
                    </p>
                    <p className="mt-1 text-xs">× {r.perDayLabel} = <b className="font-mono">${(r.cost * r.perDay).toFixed(2)}/day</b></p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-white/50">not run yet</p>
                )}
              </div>
            ))}
            <div className="flex flex-col items-center justify-center rounded-2xl bg-emerald-500/20 p-4 text-center ring-1 ring-emerald-300/50">
              {unopt && opt ? (
                <>
                  <p className="font-mono text-5xl font-black text-yellow-200">{Math.round(unopt.cost / opt.cost)}×</p>
                  <p className="text-sm font-bold">cheaper, same task</p>
                  <p className="text-xs text-white/70">
                    {Math.round((1 - (opt.full + opt.cached + opt.out) / (unopt.full + unopt.cached + unopt.out)) * 100)}% fewer tokens · {(unopt.secs - opt.secs).toFixed(1)}s faster
                  </p>
                </>
              ) : (
                <p className="text-sm text-white/60">Run the other mode to see the difference</p>
              )}
            </div>
          </div>
        )}
        <p className="mt-3 text-[11px] text-white/45">
          Simulation with realistic example sizes and Claude list prices (Dec 2026). See your real numbers with /context and /usage in Copilot, and on the ⚙️ Run-time agent page.
        </p>
      </section>
    </div>
  );
}

function Seg({ value, options, onChange, hot }: { value: string; options: [string, string][]; onChange: (v: string) => void; hot?: boolean }) {
  return (
    <div className="flex rounded-xl bg-black/40 p-0.5">
      {options.map(([v, l]) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${value === v ? (hot && v === "opt" ? "bg-gradient-to-r from-pink-500 to-orange-400" : "bg-white/25") : "text-white/70 hover:bg-white/10"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function Meter({ title, value, series, color, max }: { title: string; value: string; series: number[]; color: string; max?: number }) {
  const top = max ?? Math.max(1, ...series) * 1.1;
  const offset = HIST - series.length;
  const shifted = series.map((v, i) => `${((i + offset) / (HIST - 1)) * 100},${100 - (v / top) * 100}`).join(" ");
  return (
    <div className="glass p-3">
      <div className="flex items-baseline justify-between">
        <p className="text-[11px] font-bold uppercase tracking-wide text-white/60">{title}</p>
        <p className="font-mono text-lg font-black" style={{ color }}>{value}</p>
      </div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="mt-1 h-14 w-full rounded-lg bg-black/40">
        {[25, 50, 75].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="rgba(255,255,255,0.07)" vectorEffect="non-scaling-stroke" />)}
        {series.length > 1 && (
          <>
            <polygon points={`${(offset / (HIST - 1)) * 100},100 ${shifted} 100,100`} fill={color} opacity={0.18} />
            <polyline points={shifted} fill="none" stroke={color} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
          </>
        )}
      </svg>
    </div>
  );
}

function Counter({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className={`rounded-xl p-2 text-center ${tone}`}>
      <div className="font-mono text-lg font-black text-yellow-100">{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-white/60">{label}</div>
    </div>
  );
}
