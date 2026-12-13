import Link from "next/link";
import LaneBadge from "@/components/LaneBadge";
import { ResultsBoard } from "@/components/LabRecorder";
import { repoById } from "@/lib/repos";
import { LABS } from "@/lib/usecases";

const METHOD = [
  { n: "1", emoji: "⬜", title: "Measure BEFORE", text: "Do the task the usual way. Write down one number." },
  { n: "2", emoji: "🔧", title: "Apply ONE technique", text: "Install or switch on one repo or habit. Only one, so you know what helped." },
  { n: "3", emoji: "✨", title: "Measure AFTER", text: "Same task, same measurement. Check the result is still correct." },
  { n: "4", emoji: "📊", title: "Compare", text: "Type both numbers. The lab shows the saving and adds it to your results board." },
];

export default function UseCasesPage() {
  const groups = [
    { lane: "build" as const, title: "🛠️ Build-time labs — while you code with Copilot", note: "Done in GitHub Copilot on this course repo. Measured with /context, /usage or the X-ray tokenizer." },
    { lane: "run" as const, title: "⚙️ Run-time labs — the agent you ship", note: "Done in this app's ⚙️ Run-time agent page. Needs one API key." },
  ];
  return (
    <div className="space-y-5">
      <section className="glass p-6 space-y-4">
        <p className="text-sm font-bold text-cyan-200">Hands-on · every module</p>
        <h1 className="text-3xl sm:text-4xl font-black leading-tight">
          🧪 Use-case <span className="rainbow-text">labs</span>: prove the saving yourself
        </h1>
        <p className="max-w-3xl text-white/80">
          Each lab is one real situation. You measure it <b>before</b>, apply <b>one</b> optimisation, measure it{" "}
          <b>after</b>, and compare. No claims to trust — your own numbers.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {METHOD.map((m, i) => (
            <div key={m.n} className="relative rounded-2xl bg-black/25 p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-orange-400 text-sm font-black">{m.n}</span>
                <p className="font-black">
                  {m.emoji} {m.title}
                </p>
              </div>
              <p className="mt-2 text-sm text-white/75">{m.text}</p>
              {i < METHOD.length - 1 && <span className="absolute -right-3 top-1/2 z-10 hidden -translate-y-1/2 text-xl lg:block">➜</span>}
            </div>
          ))}
        </div>
        <p className="text-sm text-white/65">
          👉 New here? Start with <Link href="/usecases/json-payloads" className="font-bold text-yellow-200 underline">🧾 JSON tables</Link> (5 min, in
          this app) or <Link href="/usecases/noisy-output" className="font-bold text-yellow-200 underline">🧪 noisy test output</Link> (15 min, in Copilot).
        </p>
      </section>

      {groups.map((g) => (
        <section key={g.lane} className="space-y-3">
          <div>
            <h2 className="text-xl font-black">{g.title}</h2>
            <p className="text-sm text-white/60">{g.note}</p>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {LABS.filter((l) => l.lane === g.lane).map((l, i) => (
              <Link key={l.id} href={`/usecases/${l.id}`} className="glass flex flex-col p-4 transition hover:-translate-y-1 hover:bg-white/10">
                <div className="flex items-center gap-2">
                  <span className="text-3xl">{l.emoji}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wide text-white/50">Lab {g.lane === "build" ? "B" : "R"}{i + 1} · {l.time}</span>
                  <span className="ml-auto">
                    <LaneBadge lane={l.lane} />
                  </span>
                </div>
                <p className="mt-2 font-black">{l.title}</p>
                <p className="mt-1 text-xs text-white/70">{l.problem}</p>
                <p className="mt-2 text-xs">
                  <span className="text-emerald-200">Fix:</span> {l.technique}
                </p>
                <div className="mt-auto flex flex-wrap gap-1 pt-3">
                  {l.repos.map((id) => (
                    <span key={id} className="rounded bg-yellow-300/15 px-1.5 py-0.5 text-[10px] font-semibold text-yellow-200">
                      {repoById(id)?.name}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-xs font-bold text-pink-200">Open lab →</p>
              </Link>
            ))}
          </div>
        </section>
      ))}

      <ResultsBoard />
    </div>
  );
}
