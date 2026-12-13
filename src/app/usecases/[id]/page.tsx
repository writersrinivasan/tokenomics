import Link from "next/link";
import { Suspense } from "react";
import DetailSkeleton from "@/components/DetailSkeleton";
import { notFound } from "next/navigation";
import CopyCode from "@/components/CopyCode";
import LabRecorder from "@/components/LabRecorder";
import LaneBadge from "@/components/LaneBadge";
import { repoById } from "@/lib/repos";
import { LABS, labById, type LabStep } from "@/lib/usecases";

// The id is read inside <Suspense> so the shell (back link + skeleton) is shared by every link
// and navigation stays instant (Next.js "URL data outside of Suspense" insight).
export default function LabPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="space-y-5">
      <Link href="/usecases" className="text-sm text-white/60 hover:text-white">
        ← All use-case labs
      </Link>
      <Suspense fallback={<DetailSkeleton />}>
        <LabDetail params={params} />
      </Suspense>
    </div>
  );
}

export function generateStaticParams() {
  return LABS.map((l) => ({ id: l.id }));
}

async function LabDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lab = labById(id);
  if (!lab) notFound();
  const i = LABS.indexOf(lab);
  const prev = LABS[i - 1];
  const next = LABS[i + 1];

  const phases: { n: string; title: string; sub: string; steps: LabStep[]; tone: string }[] = [
    { n: "0", title: "🧰 Get ready", sub: "One-time setup", steps: lab.setup, tone: "bg-black/25" },
    { n: "1", title: "⬜ Measure BEFORE", sub: "The usual way — no optimisation", steps: lab.before, tone: "bg-white/10 ring-1 ring-white/25" },
    { n: "2", title: "🔧 Apply ONE technique", sub: lab.technique, steps: lab.apply, tone: "bg-pink-500/15 ring-1 ring-pink-300/40" },
    { n: "3", title: "✨ Measure AFTER", sub: "Same task, same measurement", steps: lab.after, tone: "bg-emerald-500/10 ring-1 ring-emerald-300/40" },
  ];

  return (
    <div className="space-y-5">

      <section className="glass p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <LaneBadge lane={lab.lane} long />
          <span className="rounded-full bg-black/30 px-2.5 py-0.5 text-xs">⏱️ {lab.time}</span>
          <span className="rounded-full bg-black/30 px-2.5 py-0.5 text-xs">📍 {lab.where}</span>
        </div>
        <h1 className="text-3xl font-black leading-tight">
          {lab.emoji} {lab.title}
        </h1>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl bg-rose-500/15 p-4 ring-1 ring-rose-300/30">
            <p className="text-xs font-bold uppercase tracking-wide text-rose-200">😩 The problem</p>
            <p className="mt-1 text-sm">{lab.problem}</p>
          </div>
          <div className="rounded-2xl bg-emerald-500/15 p-4 ring-1 ring-emerald-300/30">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-200">💡 The fix</p>
            <p className="mt-1 text-sm">{lab.technique}</p>
          </div>
          <div className="rounded-2xl bg-yellow-300/10 p-4 ring-1 ring-yellow-300/30">
            <p className="text-xs font-bold uppercase tracking-wide text-yellow-200">📏 The number you compare</p>
            <p className="mt-1 text-sm font-bold">{lab.metric.name}</p>
            <p className="mt-1 text-xs text-white/70">{lab.metric.how}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-white/60">Repos for this:</span>
          {lab.repos.map((rid) => (
            <Link key={rid} href={`/manuals/${rid}`} className="rounded-lg bg-yellow-300/15 px-2 py-1 font-semibold text-yellow-200 hover:bg-yellow-300/25">
              📘 {repoById(rid)?.name} manual
            </Link>
          ))}
        </div>
      </section>

      {/* progress strip */}
      <div className="sticky top-2 z-20 flex flex-wrap gap-1 rounded-2xl bg-slate-950/85 p-2 text-[11px] font-bold ring-1 ring-white/15 backdrop-blur-md">
        {[...phases.map((p) => ({ n: p.n, t: p.title })), { n: "4", t: "📊 Compare" }].map((p) => (
          <a key={p.n} href={`#phase-${p.n}`} className="rounded-full bg-white/10 px-3 py-1 hover:bg-white/20">
            {p.n} · {p.t}
          </a>
        ))}
      </div>

      {phases.map((p) => (
        <section key={p.n} id={`phase-${p.n}`} className={`glass scroll-mt-20 p-5 ${p.tone}`}>
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-pink-500 text-lg font-black">{p.n}</span>
            <div>
              <h2 className="text-xl font-black">{p.title}</h2>
              <p className="text-sm text-white/70">{p.sub}</p>
            </div>
          </div>
          <ol className="mt-4 space-y-3">
            {p.steps.map((s, k) => (
              <li key={k} className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-black">
                  {p.n}.{k + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{s.t}</p>
                  {s.d && <p className="text-sm text-white/75">{s.d}</p>}
                  {s.code && <CopyCode code={s.code} />}
                  {s.link && (
                    <Link href={s.link.href} target="_blank" className="mt-1 inline-block rounded-lg bg-white/10 px-2 py-1 text-xs font-bold hover:bg-white/20">
                      {s.link.label} ↗
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}

      <section id="phase-4" className="glass scroll-mt-20 p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-pink-500 text-lg font-black">4</span>
          <div>
            <h2 className="text-xl font-black">📊 Compare before vs after</h2>
            <p className="text-sm text-white/70">Type the two numbers you wrote down.</p>
          </div>
        </div>
        <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_320px]">
          <LabRecorder id={lab.id} unit={lab.metric.unit} metric={lab.metric.name} />
          <div className="space-y-3">
            <div className="rounded-2xl bg-black/30 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-white/60">🎯 What to expect</p>
              <p className="mt-1 text-sm">{lab.expect}</p>
            </div>
            <div className="rounded-2xl bg-black/30 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-white/60">💬 Discuss with the room</p>
              <p className="mt-1 text-sm">{lab.discuss}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap justify-between gap-3">
        {prev ? (
          <Link href={`/usecases/${prev.id}`} className="glass px-4 py-3 text-sm hover:bg-white/15">
            ← {prev.emoji} {prev.title}
          </Link>
        ) : <span />}
        {next ? (
          <Link href={`/usecases/${next.id}`} className="rounded-2xl bg-gradient-to-r from-violet-500 via-pink-500 to-orange-400 px-5 py-3 text-sm font-black">
            Next lab: {next.emoji} {next.title} →
          </Link>
        ) : (
          <Link href="/usecases#results" className="rounded-2xl bg-gradient-to-r from-violet-500 via-pink-500 to-orange-400 px-5 py-3 text-sm font-black">
            See your results board →
          </Link>
        )}
      </div>
    </div>
  );
}
