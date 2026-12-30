import Link from "next/link";
import { buttonClass } from "@/components/button-class";
import { Say } from "@/components/language";
import { Empty } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <Empty action={<Link href="/" className={buttonClass()}><Say>Go to home</Say></Link>}>
        This entry was not found. It may have been deleted.
      </Empty>
    </main>
  );
}
