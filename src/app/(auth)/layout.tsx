export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-5 py-10">
      <div className="stitched rounded-[22px] bg-denim px-7 py-9 text-white">
        <p className="text-4xl font-semibold tracking-tight">Khade Khata</p>
        <p className="mt-2 text-lg text-white/85">Sales, suppliers and stock in one place.</p>
      </div>
      {children}
    </main>
  );
}
