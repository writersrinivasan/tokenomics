import Link from "next/link";
import { Suspense } from "react";
import DetailSkeleton from "@/components/DetailSkeleton";
import { notFound } from "next/navigation";
import CopyCode from "@/components/CopyCode";
import LaneBadge from "@/components/LaneBadge";
import { MANUALS, manualById } from "@/lib/manuals";
import { repoById } from "@/lib/repos";
import { labById } from "@/lib/usecases";

// The id is read inside <Suspense> so the shell (back link + skeleton) is shared by every link
// and navigation stays instant (Next.js "URL data outside of Suspense" insight).
export default function ManualPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="space-y-5">
      <Link href="/manuals" className="text-sm text-white/60 hover:text-white">
        ← All repo manuals
      </Link>
      <Suspense fallback={<DetailSkeleton />}>
        <ManualDetail params={params} />
      </Suspense>
    </div>
  );
}

export function generateStaticParams() {
  return MANUALS.map((m) => ({ id: m.id }));
}

async function ManualDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = manualById(id);
  const r = repoById(id);
  if (!m || !r) notFound();
  const i = MANUALS.indexOf(m);
  const prev = MANUALS[i - 1];
  const next = MANUALS[i + 1];
  const lab = m.lab ? labById(m.lab) : undefined;

  return (
    <div className="space-y-5">

      {/* HEADER */}
      <section className="glass p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <LaneBadge lane={r.lane} long />
          <span className="rounded-full bg-black/30 px-2.5 py-0.5 text-xs">Layer: {r.layer}</span>
          <span className="rounded-full bg-black/30 px-2.5 py-0.5 text-xs">⏱️ {m.time}</span>
          <span className="rounded-full bg-black/30 px-2.5 py-0.5 text-xs">Level: {m.level}</span>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-4xl font-black">📘 {r.name}</h1>
          <a href={r.url} target="_blank" rel="noreferrer" className="rounded-xl bg-white/15 px-3 py-2 text-sm font-bold hover:bg-white/25">
            Open on GitHub ↗
          </a>
        </div>
        <p className="text-lg text-white/90">{m.plain}</p>
        <p className="rounded-xl bg-black/25 p-3 text-sm">
          <b>🧠 Think of it as:</b> {m.analogy}
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          <Box tone="bg-emerald-500/15 ring-emerald-300/30" title="✅ Use it when">{r.bestFor}</Box>
          <Box tone="bg-rose-500/15 ring-rose-300/30" title="⛔ Skip it when">{r.notFor}</Box>
          <Box tone="bg-yellow-300/10 ring-yellow-300/30" title="📣 What the project claims">
            {r.claim} <span className="block text-[10px] text-white/50">Their number — measure yours.</span>
          </Box>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        {/* STEPS */}
        <section className="glass p-5">
          <h2 className="text-xl font-black">🪜 Step by step</h2>
          <ol className="mt-4 space-y-5">
            {m.steps.map((s, k) => (
              <li key={k} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-orange-400 text-sm font-black">{k + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{s.t}</p>
                  {s.d && <p className="text-sm text-white/75">{s.d}</p>}
                  {s.code && <CopyCode code={s.code} />}
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-5 rounded-xl bg-emerald-500/15 p-3 text-sm ring-1 ring-emerald-300/30">
            <b>✅ You know it works when:</b> {m.check}
          </div>
        </section>

        {/* SIDEBAR */}
        <aside className="space-y-4">
          <Card title="💻 Works in">
            <ul className="space-y-1 text-sm">
              {m.worksIn.map((w) => (
                <li key={w}>• {w}</li>
              ))}
            </ul>
          </Card>
          <Card title="🧰 You need">
            <ul className="space-y-1 text-sm">
              {m.needs.map((w) => (
                <li key={w}>• {w}</li>
              ))}
            </ul>
          </Card>
          <Card title="⚠️ Watch out">
            <ul className="space-y-1.5 text-sm">
              {m.watchOut.map((w) => (
                <li key={w}>• {w}</li>
              ))}
            </ul>
          </Card>
          {r.inApp && (
            <Card title="👀 See the idea in this app">
              <p className="text-sm">{r.inApp}</p>
              <Link href="/routing" className="mt-2 inline-block text-xs font-bold text-pink-200 underline">
                Open ⚙️ Run-time agent →
              </Link>
            </Card>
          )}
        </aside>
      </div>

      {/* MEASURE */}
      <section className="glass p-5">
        <h2 className="text-xl font-black">📊 Measure the saving: before vs after</h2>
        <p className="mt-1 text-sm text-white/70">
          Number to compare: <b>{m.measure.metric}</b>
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <Box tone="bg-white/10 ring-white/25" title="⬜ Before">{m.measure.before}</Box>
          <Box tone="bg-pink-500/15 ring-pink-300/40" title="✨ After">{m.measure.after}</Box>
        </div>
        {lab && (
          <Link
            href={`/usecases/${lab.id}`}
            className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-violet-500/40 via-pink-500/40 to-orange-400/40 p-4 hover:from-violet-500/60"
          >
            <span>
              <span className="text-xs font-bold uppercase tracking-wide text-white/70">Guided lab with a before/after recorder</span>
              <span className="block font-black">
                🧪 {lab.emoji} {lab.title}
              </span>
            </span>
            <span className="text-sm font-bold">Open lab →</span>
          </Link>
        )}
      </section>

      <div className="flex flex-wrap justify-between gap-3">
        {prev ? (
          <Link href={`/manuals/${prev.id}`} className="glass px-4 py-3 text-sm hover:bg-white/15">
            ← {repoById(prev.id)?.name}
          </Link>
        ) : <span />}
        {next && (
          <Link href={`/manuals/${next.id}`} className="rounded-2xl bg-gradient-to-r from-violet-500 via-pink-500 to-orange-400 px-5 py-3 text-sm font-black">
            Next manual: {repoById(next.id)?.name} →
          </Link>
        )}
      </div>
    </div>
  );
}

function Box({ title, tone, children }: { title: string; tone: string; children: React.ReactNode }) {
  return (
    <div className={`rounded-2xl p-4 ring-1 ${tone}`}>
      <p className="text-xs font-bold uppercase tracking-wide text-white/70">{title}</p>
      <div className="mt-1 text-sm">{children}</div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass p-4">
      <p className="mb-2 font-black">{title}</p>
      {children}
    </div>
  );
}
