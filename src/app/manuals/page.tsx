import Link from "next/link";
import LaneBadge from "@/components/LaneBadge";
import { manualById } from "@/lib/manuals";
import { repoById } from "@/lib/repos";
import { STAGES } from "@/lib/stages";

const LEVEL_COLOR = { Easy: "bg-emerald-500/25", Medium: "bg-amber-500/25", Advanced: "bg-rose-500/25" } as const;

export default function ManualsPage() {
  return (
    <div className="space-y-5">
      <section className="glass p-6 space-y-3">
        <p className="text-sm font-bold text-cyan-200">Reference · take home</p>
        <h1 className="text-3xl sm:text-4xl font-black leading-tight">
          📘 Repo <span className="rainbow-text">manuals</span>: how to use each tool, step by step
        </h1>
        <p className="max-w-3xl text-white/80">
          One page per open-source repo. Each page covers what it does in one sentence, whether it works with Copilot,
          what you need, the exact install commands (with a copy button), how to check it works, how to measure the saving,
          and what to watch out for.
        </p>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-sky-500/20 px-2.5 py-1">💻 = works with GitHub Copilot</span>
          <span className="rounded-full bg-emerald-500/25 px-2.5 py-1">Easy</span>
          <span className="rounded-full bg-amber-500/25 px-2.5 py-1">Medium</span>
          <span className="rounded-full bg-rose-500/25 px-2.5 py-1">Advanced</span>
        </div>
        <p className="text-xs text-white/50">
          Commands come from each project&apos;s README (checked 12 Dec 2026). Projects change fast; if a command fails, the
          README wins. Savings figures are each project&apos;s own claims.
        </p>
      </section>

      {STAGES.map((s, si) => (
        <section key={s.title} className="space-y-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-white/50">Stage {si + 1} of a request</p>
            <h2 className="text-xl font-black">
              {s.emoji} {s.title} <span className="text-base font-normal text-white/60">— {s.question}</span>
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {s.ids.map((id) => {
              const r = repoById(id);
              const m = manualById(id);
              if (!r || !m) return null;
              const copilot = m.worksIn.some((w) => /copilot/i.test(w));
              return (
                <Link key={id} href={`/manuals/${id}`} className="glass flex flex-col p-4 transition hover:-translate-y-1 hover:bg-white/10">
                  <div className="flex items-center gap-2">
                    <p className="font-black">{r.name}</p>
                    {copilot && <span title="Works with GitHub Copilot">💻</span>}
                    <span className="ml-auto">
                      <LaneBadge lane={r.lane} />
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-white/75">{m.plain}</p>
                  <div className="mt-auto flex flex-wrap gap-1 pt-3 text-[10px] font-bold">
                    <span className={`rounded px-1.5 py-0.5 ${LEVEL_COLOR[m.level]}`}>{m.level}</span>
                    <span className="rounded bg-black/30 px-1.5 py-0.5">⏱️ {m.time}</span>
                    <span className="rounded bg-black/30 px-1.5 py-0.5">{m.steps.length} steps</span>
                  </div>
                  <p className="mt-2 text-xs font-bold text-pink-200">Open manual →</p>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
