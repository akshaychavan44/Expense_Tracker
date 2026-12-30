export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse space-y-4">
      <div className="h-10 w-40 rounded-xl bg-line/70" />
      <div className="h-36 rounded-3xl bg-line/70" />
      <div className="h-64 rounded-2xl bg-line/50" />
    </div>
  );
}
