"use client";

import Link from "next/link";
import { useState } from "react";
import { repoById, SITUATIONS } from "@/lib/repos";
import LaneBadge, { Step } from "./LaneBadge";

/** Offline, instant: pick a situation → see the best-fit tools, ranked. */
export default function SituationFinder() {
  const [sel, setSel] = useState(SITUATIONS[0].id);
  const s = SITUATIONS.find((x) => x.id === sel)!;
  return (
    <section className="glass p-5">
      <Step n="🎯" title="Situation finder — pick your problem, get the best tool">
        No API key needed. For a free-text description, use the 🧭 Tool advisor on the Run-time agent page.
      </Step>
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-3">
          {(["build", "run"] as const).map((lane) => (
            <div key={lane}>
              <LaneBadge lane={lane} long />
              <div className="mt-2 space-y-1.5">
                {SITUATIONS.filter((x) => x.lane === lane).map((x) => (
                  <button
                    key={x.id}
                    onClick={() => setSel(x.id)}
                    className={`block w-full rounded-xl px-3 py-2 text-left text-sm transition ${sel === x.id ? "bg-gradient-to-r from-pink-500/60 to-orange-400/60 font-bold" : "bg-black/25 hover:bg-white/10"}`}
                  >
                    {x.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-2xl bg-black/30 p-4 ring-1 ring-white/10">
          <div className="flex items-center gap-2">
            <LaneBadge lane={s.lane} long />
          </div>
          <h3 className="mt-2 text-lg font-black">{s.label}</h3>
          <p className="mt-1 text-sm text-yellow-200">Technique: {s.technique}</p>
          <Link
            href={`/usecases/${s.id}`}
            className="mt-3 inline-block rounded-xl bg-gradient-to-r from-violet-500 via-pink-500 to-orange-400 px-4 py-2 text-sm font-black"
          >
            🧪 Do the lab for this situation: before vs after →
          </Link>
          <ol className="mt-4 space-y-3">
            {s.repos.map((id, i) => {
              const r = repoById(id)!;
              return (
                <li key={id} className="rounded-xl bg-white/5 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <a href={r.url} target="_blank" rel="noreferrer" className="font-bold underline">
                      {["🥇", "🥈", "🥉", "4."][i]} {r.name} ↗
                    </a>
                    <LaneBadge lane={r.lane} />
                  </div>
                  <p className="mt-1 text-xs text-white/80">✅ <b>Best for:</b> {r.bestFor}</p>
                  <p className="mt-0.5 text-xs text-white/60">⛔ <b>Skip when:</b> {r.notFor}</p>
                  {r.inApp && <p className="mt-0.5 text-xs text-cyan-200">👀 See it working: {r.inApp} on the ⚙️ Run-time agent page</p>}
                  <code className="mt-2 block rounded bg-black/40 px-2 py-1 text-[11px] text-cyan-200">{r.install}</code>
                  <Link href={`/manuals/${id}`} className="mt-2 inline-block text-xs font-bold text-pink-200 underline">
                    📘 Step-by-step manual →
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
