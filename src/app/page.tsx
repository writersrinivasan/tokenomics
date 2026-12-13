import Link from "next/link";
import LaneBadge from "@/components/LaneBadge";
import { SESSIONS } from "@/lib/agenda";
import { LANES } from "@/lib/lanes";

export default function Home() {
  return (
    <div className="space-y-6">
      {/* HERO */}
      <section className="glass p-7">
        <p className="text-sm font-bold text-pink-200">3-hour hands-on course · GitHub Copilot · 7 modules</p>
        <h1 className="mt-1 text-4xl sm:text-5xl font-black leading-tight">
          Tokenomics: <span className="rainbow-text">Token Efficiency</span> for Coding Agents
        </h1>
        <p className="mt-3 max-w-3xl text-lg text-white/80">
          AI work has <b>two token bills</b>. One you pay while you <b>build</b> with a coding agent. The other you pay
          every time the agent you built <b>runs</b>. Today you learn to see both, cut both, and prove it.
        </p>
      </section>

      {/* TWO BILLS */}
      <section className="grid gap-5 md:grid-cols-2">
        {(["build", "run"] as const).map((lane) => {
          const l = LANES[lane];
          return (
            <div key={lane} className={`rounded-3xl bg-gradient-to-br ${l.color} p-[2px]`}>
              <div className="h-full rounded-3xl bg-[#140f2e]/92 p-6">
                <div className="text-4xl">{l.emoji}</div>
                <h2 className="mt-2 text-2xl font-black">{l.name}</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <Row k="Who spends them" v={l.who} />
                  <Row k="Who pays" v={l.paidBy} />
                  <Row k="When" v={l.when} />
                  <Row k="Levers you control" v={l.levers} />
                </dl>
                <div className="mt-5 rounded-xl bg-white/5 p-3 text-xs text-white/70">
                  {lane === "build" ? (
                    <>
                      <b>Example:</b> you ask Copilot to fix a failing test. It sends its system prompt, tool and MCP definitions,
                      AGENTS.md, the chat history and a 2,000-line test log — <b>on every turn</b>.
                    </>
                  ) : (
                    <>
                      <b>Example:</b> your support agent answers 50,000 questions a month. Each one sends a prompt plus a JSON
                      order table to GPT or Claude. Every token is multiplied by 50,000.
                    </>
                  )}
                </div>
                <p className="mt-4 text-sm font-bold">
                  In this app:{" "}
                  {lane === "build" ? (
                    <>
                      <Link className="underline" href="/xray">🔬 X-ray</Link> · <Link className="underline" href="/handoff">🤝 Handoff</Link>
                    </>
                  ) : (
                    <Link className="underline" href="/routing">⚙️ Run-time agent &amp; 🧭 Tool advisor</Link>
                  )}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* AGENDA */}
      <section className="glass p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-2xl font-black">🗓️ Agenda — 3 hours</h2>
          <div className="flex gap-2 text-xs">
            <LaneBadge lane="build" long /> <LaneBadge lane="run" long /> <LaneBadge lane="both" long />
          </div>
        </div>
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          {SESSIONS.map((s, si) => (
            <div key={s.name} className="rounded-2xl bg-black/25 p-4 ring-1 ring-white/10">
              <h3 className="text-lg font-black">
                <span className={si === 0 ? "text-sky-300" : "text-pink-300"}>{s.name}</span>
              </h3>
              <p className="text-xs text-white/60">{s.theme}</p>
              <ol className="mt-3 space-y-2">
                {s.items.map((it) => (
                  <li key={it.time} className="flex gap-3 rounded-xl bg-white/5 p-3">
                    <span className="w-11 shrink-0 font-mono text-sm font-bold text-yellow-200">{it.time}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold">{it.title}</span>
                        {it.lane && <LaneBadge lane={it.lane} />}
                        {it.handsOn && <span className="rounded-full bg-lime-400/20 px-2 py-0.5 text-[10px] font-bold text-lime-200">✋ hands-on</span>}
                      </div>
                      <p className="mt-0.5 text-xs text-white/70">{it.doing}</p>
                      {it.page && (
                        <Link href={it.page.href} className="mt-1 inline-block text-xs font-semibold text-cyan-200 underline">
                          Open {it.page.label} →
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      {/* HOW TO USE */}
      <section className="glass p-6">
        <h2 className="text-2xl font-black">🧭 How to use this app</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { n: 0, t: "🧠 How LLMs think", d: "Watch next-token prediction, then 12 NLP building blocks with real use cases and live token savings.", lane: "both" as const, href: "/how-llms-think" },
            { n: 0.5, t: "📡 Live prompt journey", d: "Watch one prompt travel through the backend — live meters, tools it searches, and the bill: unoptimised vs optimised.", lane: "both" as const, href: "/journey" },
            { n: 1, t: "🔬 X-ray", d: "No key needed. See what a coding agent sends every turn and what it costs.", lane: "build" as const, href: "/xray" },
            { n: 2, t: "⚙️ Run-time agent", d: "Add a Groq, OpenAI or Anthropic key. Switch techniques on and off; compare the bill.", lane: "run" as const, href: "/routing" },
            { n: 3, t: "🤝 Handoff", d: "Turn a long coding session into a short handoff note for a fresh chat.", lane: "build" as const, href: "/handoff" },
            { n: 4, t: "🧰 Toolbox", d: "Pick your situation; get the best-fit open-source tool, for either bill.", lane: "both" as const, href: "/resources" },
            { n: 5, t: "🧪 Use-case labs", d: "12 guided labs: measure before, apply one technique, measure after, compare.", lane: "both" as const, href: "/usecases" },
            { n: 6, t: "📘 Repo manuals", d: "Step-by-step setup for all 19 repos, with copyable commands and how to measure.", lane: "both" as const, href: "/manuals" },
          ].map((c, i) => (
            <Link key={c.href} href={c.href} className="rounded-2xl bg-black/25 p-4 ring-1 ring-white/10 transition hover:-translate-y-1 hover:bg-white/10">
              <div className="flex items-center justify-between">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-orange-400 font-black">{i + 1}</span>
                <LaneBadge lane={c.lane} />
              </div>
              <h3 className="mt-3 font-bold">{c.t}</h3>
              <p className="mt-1 text-xs text-white/70">{c.d}</p>
            </Link>
          ))}
        </div>
        <p className="mt-4 text-xs text-white/55">
          Hands-on exercises for GitHub Copilot live in the repo&apos;s <code>exercises/</code> folder — run{" "}
          <code>npm run exercises</code> to see the 4 failing tests you will fix.
        </p>
      </section>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-wide text-white/50">{k}</dt>
      <dd className="text-white/90">{v}</dd>
    </div>
  );
}
