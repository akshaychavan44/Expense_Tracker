const LOOKS = {
  main: "bg-lime text-ink hover:bg-lime-deep active:bg-lime-deep",
  soft: "bg-sky text-ink hover:bg-sky-deep active:bg-sky-deep",
  quiet: "bg-white text-ink ring-1 ring-inset ring-line hover:bg-sky-tint active:bg-sky-tint",
  danger: "bg-danger text-white hover:brightness-90 active:brightness-90",
  dangerQuiet: "text-danger hover:bg-danger/5 active:bg-danger/10",
};

export type ButtonLook = keyof typeof LOOKS;

/** Kept apart from the client components so that server pages can style links as buttons. */
export function buttonClass(look: ButtonLook = "main") {
  return `inline-flex min-h-13 items-center justify-center gap-2 rounded-full px-6 text-lg font-bold tracking-[-0.015em] transition-colors disabled:opacity-60 ${LOOKS[look]}`;
}
