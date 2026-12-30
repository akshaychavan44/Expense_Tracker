const LOOKS = {
  main: "bg-denim text-white active:bg-denim-deep hover:bg-denim-deep",
  quiet: "bg-white text-ink ring-1 ring-inset ring-line hover:bg-denim-tint active:bg-denim-tint",
  danger: "bg-danger text-white hover:brightness-90 active:brightness-90",
  dangerQuiet: "text-danger hover:bg-danger/5 active:bg-danger/10",
};

export type ButtonLook = keyof typeof LOOKS;

/** Kept apart from the client components so that server pages can style links as buttons. */
export function buttonClass(look: ButtonLook = "main") {
  return `inline-flex min-h-13 items-center justify-center gap-2 rounded-full px-6 text-lg font-semibold transition-colors disabled:opacity-60 ${LOOKS[look]}`;
}
