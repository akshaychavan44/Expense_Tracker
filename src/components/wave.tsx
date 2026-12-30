const HEIGHTS = [10, 22, 34, 18, 28, 44, 30, 14, 24, 40, 52, 36, 20, 30, 48, 56, 42, 26, 16, 32, 50, 38, 24, 12, 28, 46, 34, 20, 30, 18, 10];

/** A sound wave. It shows that the app is listening; it does not measure the voice. */
export function Wave({ on, className = "" }: { on: boolean; className?: string }) {
  return (
    <div aria-hidden data-on={on} className={`wave flex h-14 items-center justify-center gap-[3px] ${className}`}>
      {HEIGHTS.map((height, index) => (
        <span key={index} style={{ height, animationDelay: `${-((index * 137) % 900)}ms` }} />
      ))}
    </div>
  );
}
