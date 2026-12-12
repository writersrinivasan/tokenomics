"use client";

import { useEffect, useState } from "react";
import { readNdjson } from "@/lib/ndjson";
import { LONG_SESSION } from "@/lib/session-sample";
import { estimateTokens, type Usage } from "@/lib/tokens";
import { defaultSpecs, useKeys } from "@/lib/useKeys";
import KeysPanel, { ModelPicker } from "./KeysPanel";
import { Step } from "./LaneBadge";

const STEPS = [
  { id: "measure", label: "Measure", emoji: "📏" },
  { id: "draft", label: "Draft", emoji: "✍️" },
  { id: "check", label: "Check", emoji: "✅" },
  { id: "audit", label: "Audit", emoji: "🧾" },
];

export default function Handoff() {
  const k = useKeys();
  const [model, setModel] = useState("groq:llama-3.3-70b-versatile");
  const [transcript, setTranscript] = useState(LONG_SESSION);
  const [log, setLog] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [usage, setUsage] = useState<Usage[]>([]);
  const [report, setReport] = useState<Record<string, number | string | boolean> | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const connectedKey = k.connected.join(",");
  useEffect(() => {
    if (!k.ready || !k.connected.length) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- default to a connected provider
    setModel((cur) => (k.connected.some((p) => cur.startsWith(p + ":")) ? cur : defaultSpecs(k.connected).strong));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k.ready, connectedKey]);

  async function run() {
    setBusy(true);
    setLog([]);
    setNote("");
    setUsage([]);
    setReport(null);
    setError("");
    const all: Usage[] = [];
    try {
      const res = await fetch("/api/handoff", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...k.headers },
        body: JSON.stringify({ transcript, model }),
      });
      await readNdjson(res, (evt) => {
        if (evt.type !== "node") return;
        const node = String(evt.node);
        const u = (evt.update ?? {}) as Record<string, unknown>;
        let line = node;
        if (node === "check") {
          const p = u.problems as string[];
          line = p.length ? `check ✗ ${p.join("; ")} → redraft` : "check ✓ passed";
        }
        if (node === "draft") line = `draft #${u.attempts}`;
        setLog((l) => [...l, line]);
        if (u.note) setNote(String(u.note));
        if (u.usage) {
          all.push(...(u.usage as Usage[]));
          setUsage([...all]);
        }
        if (u.report) setReport(u.report as Record<string, number | string | boolean>);
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(note);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const before = estimateTokens(transcript);
  const after = estimateTokens(note);

  return (
    <div className="space-y-5">
    <section className="glass p-5">
      <Step n={1} title="🔑 Add a key (any provider)">
        The handoff writer is a small agent, so it needs one API key. Already added on another page? It&apos;s remembered.
      </Step>
      <div className="mt-3">
        <KeysPanel k={k} />
      </div>
    </section>
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="glass p-5">
        <div className="flex items-start justify-between gap-2">
          <Step n={2} title="📜 Paste the long coding session" />
          <span className="rounded-full bg-black/40 px-3 py-1 font-mono text-xs">~{before.toLocaleString()} tokens</span>
        </div>
        <p className="text-xs text-white/60 mt-1">
          Paste a real Copilot session (Copilot CLI: copy from the terminal; VS Code: right-click the chat → Copy All).
        </p>
        <textarea
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          rows={18}
          className="mt-3 w-full rounded-xl bg-black/40 p-3 font-mono text-xs outline-none ring-1 ring-white/20 focus:ring-pink-400"
        />
        <div className="mt-3">
          <ModelPicker k={k} label="Step 3 · 🧠 Model that writes the note" value={model} onChange={setModel} />
        </div>
        {k.connected.length ? (
          <button
            onClick={run}
            disabled={busy || !transcript.trim()}
            className="mt-3 w-full rounded-xl bg-gradient-to-r from-cyan-400 via-violet-500 to-pink-500 py-3 text-lg font-black disabled:opacity-40"
          >
            {busy ? "Writing handoff…" : "Step 4 · 🤝 Write the handoff note"}
          </button>
        ) : (
          <p className="mt-3 rounded-xl bg-white/10 py-3 text-center font-bold">🔑 Add a key in step 1 first</p>
        )}
        {error && <p className="mt-3 rounded-lg bg-rose-500/20 p-3 text-sm text-rose-200">{error}</p>}
      </section>

      <section className="space-y-5">
        <div className="glass p-5">
          <Step n={5} title="🔁 Watch the bounded loop (Module 6)" />
          <div className="mt-3 flex flex-wrap gap-2">
            {STEPS.map((s) => (
              <span key={s.id} className="rounded-xl bg-white/10 px-3 py-2 text-sm font-bold">
                {s.emoji} {s.label}
              </span>
            ))}
          </div>
          <p className="mt-2 text-xs text-white/60">Check fails → redraft, at most 2 attempts. Agents need a stop condition.</p>
          <ol className="mt-3 space-y-1 font-mono text-xs">
            {log.map((l, i) => (
              <li key={i}>→ {l}</li>
            ))}
          </ol>
        </div>

        <div className="glass p-5">
          <div className="flex items-center justify-between">
            <Step n={6} title="🤝 Copy the note into a NEW chat" />
            {note && (
              <button onClick={copy} className="rounded-lg bg-white/10 px-3 py-1 text-xs font-bold">
                {copied ? "Copied ✓" : "Copy for new chat"}
              </button>
            )}
          </div>
          <div className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-black/30 p-3 text-sm">
            {note || <span className="text-white/40">Goal · Current state · Decisions · Next step</span>}
          </div>
          {report && (
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <Tile label="Session" value={`${before.toLocaleString()}`} />
              <Tile label="Handoff" value={`${after.toLocaleString()}`} />
              <Tile label="Smaller by" value={`${report.ratio}×`} />
            </div>
          )}
          {usage.length > 0 && (
            <p className="mt-2 text-xs text-white/60">
              Cost to write it: {usage.reduce((s, u) => s + u.input + u.output, 0).toLocaleString()} tokens over{" "}
              {usage.length} call(s). Paid once — every later turn in the new chat carries ~{after} tokens instead of ~{before}.
            </p>
          )}
        </div>
      </section>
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
