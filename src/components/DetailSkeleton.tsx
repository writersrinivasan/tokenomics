/** Placeholder with the same shape as a manual or lab page, shown while its id is read. */
export default function DetailSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading">
      <section className="glass space-y-4 p-6">
        <div className="flex gap-2">
          <div className="h-5 w-28 rounded-full bg-white/10" />
          <div className="h-5 w-20 rounded-full bg-white/10" />
        </div>
        <div className="h-9 w-2/3 rounded-xl bg-white/15" />
        <div className="h-4 w-full rounded bg-white/10" />
        <div className="h-4 w-5/6 rounded bg-white/10" />
      </section>
      {[0, 1].map((i) => (
        <section key={i} className="glass space-y-3 p-6">
          <div className="h-6 w-1/3 rounded bg-white/15" />
          <div className="h-16 rounded-xl bg-black/30" />
        </section>
      ))}
    </div>
  );
}
