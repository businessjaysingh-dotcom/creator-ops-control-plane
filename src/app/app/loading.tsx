export default function Loading() {
  return (
    <div role="status" className="cr-card grid gap-4 p-5 motion-safe:animate-pulse">
      <span className="sr-only">Loading workspace view</span>
      <div className="h-5 w-1/3 rounded bg-[var(--surface-2)]" />
      {[1, 2, 3, 4].map(i => <div key={i} className="h-16 rounded-lg bg-[var(--surface-2)]" />)}
    </div>
  );
}
