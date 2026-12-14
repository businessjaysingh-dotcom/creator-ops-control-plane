export default function Loading() {
  return (
    <main aria-busy="true" className="cr">
      <span className="sr-only">Loading</span>
      <div aria-hidden="true" className="motion-safe:animate-pulse motion-safe:[animation-duration:1.2s]">
        <div className="h-16 border-b border-[var(--border)] bg-[var(--surface)]" />
        <div className="cr-safe-x mx-auto max-w-5xl py-8">
          <div className="mb-6 grid grid-cols-3 gap-3">
            {[1, 2, 3].map(i => <div key={i} className="cr-card h-24" />)}
          </div>
          <div className="cr-card grid gap-4 p-5">
            {[1, 2, 3, 4, 5].map(i => <div key={i} className="h-14 rounded-lg bg-[var(--surface-2)]" />)}
          </div>
        </div>
      </div>
    </main>
  );
}
