import Link from "next/link";
import { buttonClass } from "@/components/button-class";
import { Empty } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <Empty action={<Link href="/" className={buttonClass()}>Go to home</Link>}>
        This entry was not found. It may have been deleted.
      </Empty>
    </main>
  );
}
