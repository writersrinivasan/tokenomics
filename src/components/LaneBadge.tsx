import { LANES, type Lane } from "@/lib/lanes";

export default function LaneBadge({ lane, long = false }: { lane: Lane; long?: boolean }) {
  const l = LANES[lane];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${l.chip}`}>
      {l.emoji} {long ? l.name : l.short}
    </span>
  );
}

export function Step({ n, title, children }: { n: number | string; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-orange-400 text-sm font-black">
        {n}
      </span>
      <div>
        <h2 className="text-lg font-bold leading-8">{title}</h2>
        {children && <div className="text-sm text-white/70">{children}</div>}
      </div>
    </div>
  );
}

/** A banner that tells people exactly which token bill a page is about. */
export function LaneBanner({ lane, children }: { lane: Lane; children: React.ReactNode }) {
  const l = LANES[lane];
  return (
    <div className={`rounded-2xl bg-gradient-to-r ${l.color} p-[1.5px]`}>
      <div className="rounded-2xl bg-[#140f2e]/90 px-4 py-3 text-sm">
        <span className="font-black">
          {l.emoji} {l.name}
        </span>
        <span className="text-white/80"> — {children}</span>
      </div>
    </div>
  );
}
