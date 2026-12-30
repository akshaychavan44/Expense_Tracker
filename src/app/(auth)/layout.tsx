import { LanguageSwitch } from "@/components/language";
import { getTranslate } from "@/server/language";

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const t = await getTranslate();
  return (
    <main className="steel flex min-h-dvh flex-col sm:items-center sm:justify-center sm:py-10">
      <header className="w-full px-6 pt-14 pb-12 text-white sm:max-w-md sm:pt-0">
        <LanguageSwitch className="float-right bg-white/15 hover:bg-white/25 active:bg-white/25" />
        <p className="display text-6xl leading-[0.95]">
          Khade
          <br />
          <span className="marker -ml-[0.12em]">Khata</span>
        </p>
        <p className="mt-5 text-lg text-white/90">{t("Sales, suppliers and stock in one place.")}</p>
      </header>
      <div className="w-full grow rounded-t-[28px] bg-white px-5 pt-8 pb-10 sm:max-w-md sm:grow-0 sm:rounded-[28px]">{children}</div>
    </main>
  );
}
