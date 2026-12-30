import { CatalogProvider } from "@/components/catalog";
import { BottomNav } from "@/components/nav";
import { ToastProvider } from "@/components/toast";
import { VoiceProvider } from "@/components/voice";
import { requireUser } from "@/server/auth";
import { getCatalog } from "@/server/catalog";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireUser();
  const catalog = await getCatalog();
  return (
    <CatalogProvider catalog={catalog}>
      <ToastProvider>
        <VoiceProvider>
          <main className="mx-auto max-w-xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-36">{children}</main>
          <BottomNav />
        </VoiceProvider>
      </ToastProvider>
    </CatalogProvider>
  );
}
