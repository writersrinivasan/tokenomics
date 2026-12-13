import Link from "next/link";
import LaneBadge from "@/components/LaneBadge";
import SituationFinder from "@/components/SituationFinder";
import { LANES, type Lane } from "@/lib/lanes";
import { REPOS, type Layer } from "@/lib/repos";

const LAYER_COLOR: Record<Layer, string> = {
  Context: "from-violet-500 to-fuchsia-500",
  Memory: "from-lime-400 to-green-500",
  Input: "from-cyan-400 to-blue-500",
  Output: "from-pink-500 to-rose-500",
  Cache: "from-emerald-400 to-teal-500",
  Route: "from-indigo-400 to-purple-600",
  Measure: "from-amber-400 to-orange-500",
};

export default function Resources() {
  return (
    <div className="space-y-6">
      <section className="glass p-6">
        <p className="text-sm font-bold text-emerald-200">Module 6 · and the take-home list</p>
        <h1 className="text-3xl font-black">
          The <span className="rainbow-text">token-saving toolbox</span>
        </h1>
        <p className="mt-2 max-w-3xl text-white/75">
          {REPOS.length} open-source projects, sorted by which bill they cut. Every card says when it&apos;s the best pick
          and when to skip it. Savings figures are each project&apos;s own claims — measure them on your own work.
        </p>
      </section>

      <SituationFinder />

      {(["build", "run", "both"] as Lane[]).map((lane) => (
        <section key={lane}>
          <div className={`mb-3 rounded-2xl bg-gradient-to-r ${LANES[lane].color} p-[1.5px]`}>
            <div className="rounded-2xl bg-[#140f2e]/90 px-4 py-2.5">
              <h2 className="text-lg font-black">
                {LANES[lane].emoji} {lane === "both" ? "Helps both bills" : LANES[lane].name}
              </h2>
              <p className="text-xs text-white/70">
                {lane === "build" && "Cut what your coding agent (Copilot) spends while you develop."}
                {lane === "run" && "Cut what your deployed agent spends on API calls, request after request."}
                {lane === "both" && "Useful while building with a coding agent and inside the agents you ship."}
              </p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {REPOS.filter((r) => r.lane === lane).map((r) => (
              <Link key={r.url} href={`/manuals/${r.id}`} className="glass block p-5 transition hover:-translate-y-1 hover:bg-white/12">
                <div className="flex items-center justify-between">
                  <span className={`rounded-full bg-gradient-to-r ${LAYER_COLOR[r.layer]} px-2.5 py-0.5 text-[11px] font-bold`}>{r.layer}</span>
                  <LaneBadge lane={r.lane} />
                </div>
                <h3 className="mt-3 text-lg font-bold">{r.name}</h3>
                <p className="mt-1 text-sm text-white/75">{r.what}</p>
                <p className="mt-3 text-xs text-white/85">✅ <b>Best for:</b> {r.bestFor}</p>
                <p className="mt-1 text-xs text-white/60">⛔ <b>Skip when:</b> {r.notFor}</p>
                {r.inApp && <p className="mt-1 text-xs text-cyan-200">👀 In this app: {r.inApp}</p>}
                <p className="mt-2 text-xs font-semibold text-yellow-200">{r.claim}</p>
                <code className="mt-3 block rounded-lg bg-black/40 px-3 py-2 text-xs text-cyan-200 break-all">{r.install}</code>
                <p className="mt-3 text-xs font-bold text-pink-200">📘 Step-by-step manual →</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
