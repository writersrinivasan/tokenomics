"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LABS } from "@/lib/usecases";

// Results stay in this browser only.
export type LabResult = { before: string; after: string; ok: "yes" | "no" | ""; note: string };
const KEY = "tokenomics-labs";

export function loadResults(): Record<string, LabResult> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function saving(r?: LabResult): number | null {
  const b = Number(r?.before);
  const a = Number(r?.after);
  if (!r || !r.before || !r.after || !Number.isFinite(b) || !Number.isFinite(a) || b <= 0) return null;
  return Math.round((1 - a / b) * 100);
}

/** Step 4 of every lab: type the BEFORE and AFTER numbers, see the difference. */
export default function LabRecorder({ id, unit, metric }: { id: string; unit: string; metric: string }) {
  const [r, setR] = useState<LabResult>({ before: "", after: "", ok: "", note: "" });
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load saved results from this browser
    setR(loadResults()[id] ?? { before: "", after: "", ok: "", note: "" });
  }, [id]);

  function update(patch: Partial<LabResult>) {
    const next = { ...r, ...patch };
    setR(next);
    localStorage.setItem(KEY, JSON.stringify({ ...loadResults(), [id]: next }));
  }

  const pct = saving(r);
  const b = Number(r.before) || 0;
  const a = Number(r.after) || 0;
  const max = Math.max(b, a, 1);

  return (
    <div className="space-y-4">
      <p className="text-sm text-white/75">
        Metric: <b>{metric}</b> <span className="text-white/50">({unit})</span>
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="rounded-xl bg-white/10 p-3">
          <span className="text-xs font-bold uppercase tracking-wide text-white/60">⬜ Before (step 1)</span>
          <input
            inputMode="decimal"
            value={r.before}
            onChange={(e) => update({ before: e.target.value.replace(/[^0-9.]/g, "") })}
            placeholder="e.g. 24000"
            className="mt-1 w-full rounded-lg bg-black/40 px-3 py-2 font-mono text-xl outline-none ring-1 ring-white/20 focus:ring-pink-400"
          />
        </label>
        <label className="rounded-xl bg-gradient-to-br from-pink-500/25 to-orange-400/25 p-3">
          <span className="text-xs font-bold uppercase tracking-wide text-white/60">✨ After (step 3)</span>
          <input
            inputMode="decimal"
            value={r.after}
            onChange={(e) => update({ after: e.target.value.replace(/[^0-9.]/g, "") })}
            placeholder="e.g. 900"
            className="mt-1 w-full rounded-lg bg-black/40 px-3 py-2 font-mono text-xl outline-none ring-1 ring-white/20 focus:ring-pink-400"
          />
        </label>
      </div>

      {(b > 0 || a > 0) && (
        <div className="space-y-2">
          <Bar label="Before" value={b} max={max} color="bg-white/60" unit={unit} />
          <Bar label="After" value={a} max={max} color="bg-gradient-to-r from-pink-500 to-orange-400" unit={unit} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">Was the result still correct?</span>
        {(["yes", "no"] as const).map((v) => (
          <button
            key={v}
            onClick={() => update({ ok: r.ok === v ? "" : v })}
            className={`rounded-lg px-3 py-1 text-xs font-bold ${r.ok === v ? (v === "yes" ? "bg-emerald-500" : "bg-rose-500") : "bg-white/10 hover:bg-white/20"}`}
          >
            {v === "yes" ? "👍 yes" : "👎 no"}
          </button>
        ))}
      </div>
      <textarea
        value={r.note}
        onChange={(e) => update({ note: e.target.value })}
        rows={2}
        placeholder="Notes: model used, turns, anything surprising…"
        className="w-full rounded-xl bg-black/40 p-3 text-sm outline-none ring-1 ring-white/20 focus:ring-pink-400"
      />

      <div className={`rounded-2xl p-4 text-center ${pct == null ? "bg-black/30" : pct > 0 && r.ok !== "no" ? "bg-emerald-500/25 ring-1 ring-emerald-300/50" : "bg-rose-500/20 ring-1 ring-rose-300/40"}`}>
        {pct == null ? (
          <p className="text-sm text-white/60">Type both numbers to see the difference.</p>
        ) : (
          <>
            <p className="font-mono text-4xl font-black text-yellow-200">{pct > 0 ? `−${pct}%` : `+${-pct}%`}</p>
            <p className="text-sm">
              {pct > 0 ? `${(b - a).toLocaleString()} ${unit} saved` : "No saving here"}
              {r.ok === "no" && " — but the result got worse, so it isn't a real saving"}
              {r.ok === "yes" && pct > 0 && " — and still correct ✅"}
            </p>
          </>
        )}
      </div>
      <p className="text-[11px] text-white/45">Saved in this browser only. See all your labs on the <Link href="/usecases#results" className="underline">results board</Link>.</p>
    </div>
  );
}

function Bar({ label, value, max, color, unit }: { label: string; value: number; max: number; color: string; unit: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span>{label}</span>
        <span className="font-mono">
          {value.toLocaleString()} {unit}
        </span>
      </div>
      <div className="mt-1 h-3 rounded-full bg-white/10">
        <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${Math.max(1, (value / max) * 100)}%` }} />
      </div>
    </div>
  );
}

/** Every lab with its before/after, on the Use-case labs page. */
export function ResultsBoard() {
  const [all, setAll] = useState<Record<string, LabResult>>({});
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load saved results from this browser
    setAll(loadResults());
  }, []);
  const done = LABS.filter((l) => saving(all[l.id]) != null);

  return (
    <section id="results" className="glass scroll-mt-24 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-black">📊 Your results board — before vs after, every lab</h2>
        {done.length > 0 && (
          <button
            onClick={() => {
              localStorage.removeItem(KEY);
              setAll({});
            }}
            className="text-xs text-white/50 underline"
          >
            clear all
          </button>
        )}
      </div>
      {done.length === 0 ? (
        <p className="mt-2 text-sm text-white/60">No results yet. Open a lab, do steps 1–3, and type your two numbers in step 4.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-white/60">
              <tr>
                <th className="py-1 pr-3">Lab</th>
                <th className="py-1 pr-3 text-right">Before</th>
                <th className="py-1 pr-3 text-right">After</th>
                <th className="py-1 pr-3 text-right">Change</th>
                <th className="py-1">Still correct?</th>
              </tr>
            </thead>
            <tbody>
              {done.map((l) => {
                const r = all[l.id];
                const p = saving(r)!;
                return (
                  <tr key={l.id} className="border-t border-white/10">
                    <td className="py-1.5 pr-3">
                      <Link href={`/usecases/${l.id}`} className="underline-offset-2 hover:underline">
                        {l.emoji} {l.title}
                      </Link>
                    </td>
                    <td className="py-1.5 pr-3 text-right font-mono">{Number(r.before).toLocaleString()}</td>
                    <td className="py-1.5 pr-3 text-right font-mono">{Number(r.after).toLocaleString()}</td>
                    <td className={`py-1.5 pr-3 text-right font-mono font-black ${p > 0 ? "text-emerald-300" : "text-rose-300"}`}>{p > 0 ? `−${p}%` : `+${-p}%`}</td>
                    <td className="py-1.5">{r.ok === "yes" ? "👍" : r.ok === "no" ? "👎" : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
