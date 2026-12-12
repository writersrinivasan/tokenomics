"use client";

import { useEffect, useState } from "react";
import { checkNote, MAX_ATTEMPTS, MAX_WORDS, splitSections } from "@/lib/handoff-rules";
import { readNdjson } from "@/lib/ndjson";
import { LONG_SESSION } from "@/lib/session-sample";
import { estimateTokens, type Usage } from "@/lib/tokens";
import { defaultSpecs, useKeys } from "@/lib/useKeys";
import KeysPanel, { ModelPicker } from "./KeysPanel";
import { Step } from "./LaneBadge";

type Stage = "measure" | "draft" | "check" | "audit";
type StageState = "waiting" | "running" | "done" | "failed";

// Plain-language description of each step of the agent.
const STAGES: { id: Stage; emoji: string; name: string; who: string; free: boolean; what: string }[] = [
  { id: "measure", emoji: "📏", name: "Measure", who: "Plain code", free: true, what: "Counts how big your session is, so we can compare later." },
  { id: "draft", emoji: "✍️", name: "Draft", who: "AI model", free: false, what: "Reads the whole session and writes a short note with 4 headings. The only step that costs tokens." },
  { id: "check", emoji: "✅", name: "Check", who: "Plain code", free: true, what: `Checks the note: all 4 headings there? Under ${MAX_WORDS} words? If not, sends it back to Draft with the list of problems.` },
  { id: "audit", emoji: "🧾", name: "Report", who: "Plain code", free: true, what: "Compares the session size with the note size and adds up what writing the note cost." },
];

const SECTION_STYLE: Record<string, { emoji: string; color: string; hint: string }> = {
  goal: { emoji: "🎯", color: "border-pink-400", hint: "What “done” means" },
  "current state": { emoji: "📍", color: "border-amber-300", hint: "What works, what's failing" },
  decisions: { emoji: "⚖️", color: "border-cyan-300", hint: "Choices already made — so the new chat doesn't reopen them" },
  "next step": { emoji: "👉", color: "border-emerald-300", hint: "The one thing to do first" },
  files: { emoji: "📁", color: "border-violet-300", hint: "Where to look" },
};

// For the built-in sample: did the note keep what matters and drop the noise?
const SAMPLE_CHECKS: { label: string; test: (n: string) => boolean }[] = [
  { label: "Kept the goal: fix the 50+ item checkout timeout and the failing discount test", test: (n) => /timeout|50\+?|504/i.test(n) },
  { label: "Kept decision 1: no caching (prices change during sales)", test: (n) => /cach/i.test(n) },
  { label: "Kept decision 2: no database schema change this sprint", test: (n) => /schema/i.test(n) },
  { label: "Kept the business rule: 10% off for 50+ items (SHOP-482)", test: (n) => /10\s?%|SHOP-482/i.test(n) },
  { label: "Next step names the exact place to work (checkout.ts / priceCartV2)", test: (n) => /checkout\.ts|priceCartV2/i.test(n) },
];

const ASK_COPILOT = `Write a handoff note so I can continue this work in a new chat.
Use these headings: ## Goal, ## Current state, ## Decisions, ## Next step, ## Files.
Under ${MAX_WORDS} words. Keep exact file names, test names, errors and commands.
Leave out small talk, dead ends and anything already solved.`;

export default function Handoff() {
  const k = useKeys();
  const [model, setModel] = useState("groq:llama-3.3-70b-versatile");
  const [transcript, setTranscript] = useState(LONG_SESSION);
  const [stages, setStages] = useState<Record<Stage, StageState>>(blank());
  const [now, setNow] = useState("");
  const [timeline, setTimeline] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [usage, setUsage] = useState<Usage[]>([]);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");

  const connectedKey = k.connected.join(",");
  useEffect(() => {
    if (!k.ready || !k.connected.length) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- default to a connected provider
    setModel((cur) => (k.connected.some((p) => cur.startsWith(p + ":")) ? cur : defaultSpecs(k.connected).strong));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k.ready, connectedKey]);

  async function run() {
    setBusy(true);
    setStages({ ...blank(), measure: "running" });
    setNow("📏 Measuring your session…");
    setTimeline([]);
    setNote("");
    setUsage([]);
    setDone(false);
    setError("");
    const all: Usage[] = [];
    let attempts = 0;
    try {
      const res = await fetch("/api/handoff", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...k.headers },
        body: JSON.stringify({ transcript, model }),
      });
      await readNdjson(res, (evt) => {
        if (evt.type !== "node") return;
        const node = String(evt.node) as Stage;
        const u = (evt.update ?? {}) as Record<string, unknown>;
        if (node === "measure") {
          setStages((s) => ({ ...s, measure: "done", draft: "running" }));
          setTimeline((t) => [...t, `📏 Session measured: about ${Number(u.transcriptTokens).toLocaleString()} tokens.`]);
          setNow("✍️ The AI model is reading your session and writing draft #1…");
        }
        if (node === "draft") {
          const n = Number(u.attempts);
          attempts = n;
          setNote(String(u.note ?? ""));
          setStages((s) => ({ ...s, draft: "done", check: "running" }));
          setTimeline((t) => [...t, `✍️ Draft #${n} written by the AI model.`]);
          setNow(`✅ Checking draft #${n} against the rules…`);
        }
        if (node === "check") {
          const problems = (u.problems as string[]) ?? [];
          if (problems.length && attempts < MAX_ATTEMPTS) {
            setStages((s) => ({ ...s, check: "failed", draft: "running" }));
            setTimeline((t) => [...t, `❌ Check failed: ${problems.join("; ")}. → Sent back to Draft with this list.`]);
            setNow(`✍️ Rewriting the note to fix the problems (draft ${attempts + 1} of ${MAX_ATTEMPTS})…`);
          } else if (problems.length) {
            setStages((s) => ({ ...s, check: "failed", audit: "running" }));
            setTimeline((t) => [
              ...t,
              `❌ Check failed again: ${problems.join("; ")}.`,
              `⏹️ Stop rule reached (${MAX_ATTEMPTS} drafts). The agent stops instead of looping forever — fix the note by hand before using it.`,
            ]);
            setNow("🧾 Writing the report…");
          } else {
            setStages((s) => ({ ...s, check: "done", audit: "running" }));
            setTimeline((t) => [...t, "✅ Check passed: all 4 headings present and short enough."]);
            setNow("🧾 Writing the report…");
          }
        }
        if (node === "audit") {
          setStages((s) => ({ ...s, audit: "done" }));
          setTimeline((t) => [...t, "🧾 Report ready."]);
          setNow("🎉 Done — your handoff note is below (step 5).");
          setDone(true);
        }
        if (u.usage) {
          all.push(...(u.usage as Usage[]));
          setUsage([...all]);
        }
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setNow("");
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string, what: string) {
    await navigator.clipboard.writeText(text);
    setCopied(what);
    setTimeout(() => setCopied(""), 1500);
  }

  const before = estimateTokens(transcript);
  const after = estimateTokens(note);
  const writeCost = usage.reduce((s, u) => s + u.input + u.output, 0);
  const checks = note ? checkNote(note) : [];
  const sections = note ? splitSections(note) : [];
  const isSample = transcript === LONG_SESSION;
  const TURNS = 10;
  const keepGoing = before * TURNS;
  const handoff = writeCost + after * TURNS;

  return (
    <div className="space-y-5">
      {/* STEP 1 */}
      <section className="glass p-5">
        <Step n={1} title="🔑 Add one API key (any provider)">
          The note is written by a small AI agent, so it needs one key — Groq, OpenAI or Anthropic. Added it on another
          page already? It&apos;s remembered.
        </Step>
        <div className="mt-3">
          <KeysPanel k={k} />
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        {/* STEP 2 + 3 */}
        <section className="glass p-5">
          <div className="flex items-start justify-between gap-2">
            <Step n={2} title="📜 Paste a long coding session">
              Copilot in VS Code: right-click in the chat → <b>Copy All</b>. Copilot CLI: select and copy from the terminal.
            </Step>
            <span className="shrink-0 rounded-full bg-black/40 px-3 py-1 font-mono text-xs">~{before.toLocaleString()} tokens</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => setTranscript(LONG_SESSION)} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${isSample ? "bg-white/25" : "bg-white/10 hover:bg-white/20"}`}>
              📄 Use the sample session
            </button>
            <button onClick={() => setTranscript("")} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20">
              🧹 Clear — I&apos;ll paste my own
            </button>
          </div>
          {isSample && (
            <p className="mt-2 rounded-lg bg-white/5 p-2 text-xs text-white/70">
              <b>About the sample:</b> a realistic, messy chat about a checkout bug — small talk, a search returning 37 matches,
              a 1,900-line test dump, an off-topic tangent, a rejected idea (caching), a reverted change, and two decisions
              that must not be lost. A good note keeps the decisions and drops the noise.
            </p>
          )}
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            rows={14}
            placeholder="Paste your Copilot chat here…"
            className="mt-3 w-full rounded-xl bg-black/40 p-3 font-mono text-xs outline-none ring-1 ring-white/20 focus:ring-pink-400"
          />
          <div className="mt-3">
            <ModelPicker k={k} label="Step 3 · 🧠 Pick the model that writes the note" hint="A mid-size model is plenty — this is summarising, not coding." value={model} onChange={setModel} />
          </div>
          {k.connected.length ? (
            <button
              onClick={run}
              disabled={busy || !transcript.trim()}
              className="mt-3 w-full rounded-xl bg-gradient-to-r from-cyan-400 via-violet-500 to-pink-500 py-3 text-lg font-black disabled:opacity-40"
            >
              {busy ? "Working…" : "Step 4 · 🤝 Write my handoff note"}
            </button>
          ) : (
            <p className="mt-3 rounded-xl bg-white/10 py-3 text-center font-bold">🔑 Add a key in step 1 first</p>
          )}
          {error && <p className="mt-3 rounded-lg bg-rose-500/20 p-3 text-sm text-rose-200">{error}</p>}
        </section>

        {/* WHAT HAPPENS */}
        <section className="glass p-5">
          <Step n="⚙️" title="What happens when you click">
            A small agent with 4 steps. Only <b>Draft</b> uses AI; the others are plain code and cost nothing.
          </Step>
          <ol className="mt-4 space-y-2">
            {STAGES.map((st) => (
              <StageCard key={st.id} st={st} state={stages[st.id]} />
            ))}
          </ol>
          <div className="mt-3 rounded-xl bg-violet-500/15 p-3 text-xs text-violet-100">
            <b>🔁 Why the loop back from Check to Draft has a limit:</b> if the AI keeps missing a heading, an unlimited loop
            would keep spending tokens forever. So the agent stops after {MAX_ATTEMPTS} drafts. This is a{" "}
            <b>bounded loop</b> — every agent loop needs a stop rule (Module 6).
          </div>
          {(now || timeline.length > 0) && (
            <div className="mt-3 rounded-xl bg-black/30 p-3">
              {now && <p className="text-sm font-bold text-yellow-200">{now}</p>}
              <ol className="mt-2 space-y-1 text-xs text-white/80">
                {timeline.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ol>
            </div>
          )}
        </section>
      </div>

      {/* STEP 5 — RESULT */}
      <section className="glass p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <Step n={5} title="📝 Your handoff note">
            Four short sections. Read it before you use it — you are the one who knows if something important is missing.
          </Step>
          {note && (
            <button onClick={() => copy(note, "note")} className="rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-500 px-4 py-2 text-sm font-black text-black">
              {copied === "note" ? "Copied ✓" : "📋 Copy note"}
            </button>
          )}
        </div>
        {!note ? (
          <p className="mt-4 rounded-xl bg-black/25 p-6 text-center text-sm text-white/45">
            Your note will appear here: 🎯 Goal · 📍 Current state · ⚖️ Decisions · 👉 Next step
          </p>
        ) : (
          <div className="mt-4 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
            <div className="space-y-2">
              {sections.length ? (
                sections.map((sec, i) => {
                  const style = SECTION_STYLE[sec.heading.toLowerCase()] ?? { emoji: "📌", color: "border-white/30", hint: "" };
                  return (
                    <div key={i} className={`rounded-xl border-l-4 ${style.color} bg-black/30 p-3`}>
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-black">{style.emoji} {sec.heading}</span>
                        {style.hint && <span className="text-[11px] text-white/50">{style.hint}</span>}
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-white/90">{sec.body}</p>
                    </div>
                  );
                })
              ) : (
                <pre className="whitespace-pre-wrap rounded-xl bg-black/30 p-3 text-sm">{note}</pre>
              )}
            </div>
            <div className="space-y-4">
              <div className="rounded-xl bg-black/30 p-3">
                <p className="text-sm font-bold">✅ Rules check (automatic)</p>
                <ul className="mt-2 space-y-1 text-xs">
                  {checks.map((c) => (
                    <li key={c.label}>
                      {c.ok ? "✅" : "❌"} {c.label} {c.detail && <span className="text-white/50">({c.detail})</span>}
                    </li>
                  ))}
                </ul>
              </div>
              {isSample && (
                <div className="rounded-xl bg-black/30 p-3">
                  <p className="text-sm font-bold">🔍 Quality check: did it keep what matters?</p>
                  <p className="text-[11px] text-white/55">The rules check above only looks at structure. This looks at content.</p>
                  <ul className="mt-2 space-y-1 text-xs">
                    {SAMPLE_CHECKS.map((c) => (
                      <li key={c.label}>{c.test(note) ? "✅" : "⚠️"} {c.label}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[11px] text-white/55">
                    ⚠️ = missing. That&apos;s exactly what lossy compaction looks like — add it back by hand before you use the note.
                  </p>
                </div>
              )}
              {done && (
                <div className="grid grid-cols-3 gap-2 text-center">
                  <Tile label="Session" value={`~${before.toLocaleString()}`} />
                  <Tile label="Note" value={`~${after.toLocaleString()}`} />
                  <Tile label="Smaller by" value={after ? `${Math.max(1, Math.round(before / after))}×` : "–"} />
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* STEP 6 — USE IT */}
      <section className="glass p-5">
        <Step n={6} title="🚀 Continue in a NEW chat with the note">
          The point is the fresh start: the new chat carries only the note, not the whole old conversation.
        </Step>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <HowTo
            title="💻 VS Code (Copilot Chat)"
            steps={[
              "Click 📋 Copy note above.",
              "Start a new chat session: ⌘N (Mac) or Ctrl+N (Windows/Linux) in the Chat view.",
              "Paste the note as your first message.",
              "Add one line: “Continue from the Next step.”",
            ]}
          />
          <HowTo
            title="⌨️ Copilot CLI"
            steps={[
              "Click 📋 Copy note above.",
              "Type /clear (or /new) to start a fresh conversation.",
              "Paste the note as your first message.",
              "Add one line: “Continue from the Next step.”",
            ]}
          />
        </div>
        <div className="mt-4 rounded-xl bg-black/30 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold">💡 No app at work? Ask Copilot to write the note itself, in the old chat:</p>
            <button onClick={() => copy(ASK_COPILOT, "prompt")} className="rounded-lg bg-white/10 px-3 py-1 text-xs font-bold">
              {copied === "prompt" ? "Copied ✓" : "📋 Copy prompt"}
            </button>
          </div>
          <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-black/40 p-3 text-xs text-cyan-100">{ASK_COPILOT}</pre>
        </div>
      </section>

      {/* STEP 7 — TOKEN MATH */}
      <section className="glass p-5">
        <Step n={7} title={`🧮 Why it pays off: the next ${TURNS} messages`}>
          Every new message re-sends the history. Here is the history part of the bill for your next {TURNS} messages.
        </Step>
        {done ? (
          <div className="mt-4 space-y-3">
            <MathBar
              label={`🏃 Keep the old chat: ${TURNS} × ~${before.toLocaleString()} tokens of history`}
              value={keepGoing}
              max={Math.max(keepGoing, handoff)}
              color="from-rose-400 to-orange-500"
            />
            <MathBar
              label={`🤝 Handoff: ${writeCost.toLocaleString()} tokens once to write the note + ${TURNS} × ~${after.toLocaleString()}`}
              value={handoff}
              max={Math.max(keepGoing, handoff)}
              color="from-emerald-400 to-cyan-500"
            />
            <p className="text-sm">
              {keepGoing > handoff ? (
                <>
                  ✅ The handoff saves about <b className="text-yellow-200">{(keepGoing - handoff).toLocaleString()} tokens</b> (
                  {Math.round(((keepGoing - handoff) / keepGoing) * 100)}%) over the next {TURNS} messages — and the gap grows
                  with every message.
                </>
              ) : (
                <>ℹ️ For a session this short, a handoff isn&apos;t worth it yet. It pays off once the chat is long.</>
              )}
            </p>
            <p className="text-[11px] text-white/50">
              Counts only the chat history. The system prompt, tools and instructions are re-sent either way. The note is
              written with your API key (⚙️ run-time tokens, paid once) to save your coding agent&apos;s 🛠️ build-time tokens
              on every later message.
            </p>
          </div>
        ) : (
          <p className="mt-4 rounded-xl bg-black/25 p-4 text-center text-sm text-white/45">Write a note first — the comparison appears here.</p>
        )}
      </section>
    </div>
  );
}

function blank(): Record<Stage, StageState> {
  return { measure: "waiting", draft: "waiting", check: "waiting", audit: "waiting" };
}

function StageCard({ st, state }: { st: (typeof STAGES)[number]; state: StageState }) {
  const ring =
    state === "running"
      ? "ring-2 ring-yellow-300 node-active"
      : state === "done"
        ? "ring-1 ring-emerald-300/60 bg-emerald-500/10"
        : state === "failed"
          ? "ring-1 ring-rose-300/60 bg-rose-500/10"
          : "ring-1 ring-white/10";
  const label = { waiting: "waiting", running: "running…", done: "done ✓", failed: "failed → redraft" }[state];
  return (
    <li className={`flex gap-3 rounded-xl bg-black/25 p-3 ${ring}`}>
      <span className="text-2xl">{st.emoji}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold">{st.name}</span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${st.free ? "bg-emerald-500/25 text-emerald-100" : "bg-pink-500/30 text-pink-100"}`}>
            {st.who} · {st.free ? "free" : "uses tokens"}
          </span>
          <span className="ml-auto text-[11px] text-white/60">{label}</span>
        </div>
        <p className="mt-0.5 text-xs text-white/70">{st.what}</p>
      </div>
    </li>
  );
}

function HowTo({ title, steps }: { title: string; steps: string[] }) {
  return (
    <div className="rounded-xl bg-black/30 p-4">
      <p className="font-bold">{title}</p>
      <ol className="mt-2 space-y-1.5 text-sm">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/15 text-[11px] font-black">{i + 1}</span>
            <span className="text-white/85">{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function MathBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between gap-2 text-xs">
        <span className="text-white/85">{label}</span>
        <span className="font-mono font-bold text-yellow-200">{value.toLocaleString()}</span>
      </div>
      <div className="mt-1 h-3 rounded-full bg-white/10">
        <div className={`h-full rounded-full bg-gradient-to-r ${color}`} style={{ width: `${Math.max(2, (value / max) * 100)}%` }} />
      </div>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-black/30 p-2">
      <div className="font-mono text-lg font-black text-yellow-200">{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-white/60">{label}</div>
    </div>
  );
}
