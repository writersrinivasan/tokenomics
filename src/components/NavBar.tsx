"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// In the order the course uses them (see the agenda on the Overview page).
export const PAGES = [
  { href: "/", label: "Overview", emoji: "🗓️", tag: "start here", lane: "" },
  { href: "/how-llms-think", label: "How LLMs think", emoji: "🧠", tag: "Module 1 · foundations", lane: "🔁" },
  { href: "/journey", label: "Live prompt journey", emoji: "📡", tag: "the wow demo", lane: "🔁" },
  { href: "/xray", label: "X-ray", emoji: "🔬", tag: "Modules 1 · 3 · 5", lane: "🛠️" },
  { href: "/routing", label: "Run-time agent", emoji: "⚙️", tag: "Modules 2 · 7", lane: "⚙️" },
  { href: "/handoff", label: "Handoff", emoji: "🤝", tag: "Module 4", lane: "🛠️" },
  { href: "/resources", label: "Toolbox", emoji: "🧰", tag: "Modules 5 · 6", lane: "🔁" },
  { href: "/usecases", label: "Use-case labs", emoji: "🧪", tag: "before vs after", lane: "🔁" },
  { href: "/manuals", label: "Repo manuals", emoji: "📘", tag: "step-by-step setup", lane: "🔁" },
];

export function NavBar() {
  const path = usePathname();
  return (
    <nav className="flex flex-wrap justify-end gap-2 text-sm font-semibold">
      {PAGES.map((p, i) => {
        const here = p.href === "/" ? path === "/" : path === p.href || path.startsWith(p.href + "/");
        return (
          <Link
            key={p.href}
            href={p.href}
            aria-current={here ? "page" : undefined}
            className={`flex items-center gap-2 rounded-2xl px-3 py-1.5 transition ${here ? "bg-gradient-to-r from-pink-500 to-orange-400 shadow-lg shadow-pink-500/30" : "glass hover:bg-white/15"}`}
          >
            <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black ${here ? "bg-white text-pink-600" : "bg-white/15"}`}>
              {i === 0 ? "★" : i}
            </span>
            <span className="leading-tight">
              {p.emoji} {p.label}
              <span className="block text-[9px] font-normal opacity-70">
                {p.lane} {p.tag}
              </span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

/** "Next page" link at the bottom of every page, so nobody wonders where to go. */
export function NextPage() {
  const path = usePathname();
  const i = PAGES.findIndex((p) => p.href === path);
  if (i < 0) return null;
  const prev = PAGES[i - 1];
  const next = PAGES[i + 1];
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
      {prev ? (
        <Link href={prev.href} className="glass px-4 py-3 text-sm hover:bg-white/15">
          ← {prev.emoji} {prev.label}
        </Link>
      ) : <span />}
      {next ? (
        <Link href={next.href} className="rounded-2xl bg-gradient-to-r from-violet-500 via-pink-500 to-orange-400 px-5 py-3 text-sm font-black shadow-lg shadow-pink-500/30 hover:scale-[1.02]">
          Next: {next.emoji} {next.label} →<span className="block text-[10px] font-normal opacity-80">{next.tag}</span>
        </Link>
      ) : (
        <Link href="/" className="glass px-4 py-3 text-sm hover:bg-white/15">Back to the agenda ↺</Link>
      )}
    </div>
  );
}
