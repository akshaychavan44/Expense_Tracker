import { today } from "@/lib/dates";
import { fileResponse, guarded } from "@/server/api";
import { getUser } from "@/server/auth";
import { createBackup } from "@/server/backup";

export const POST = guarded(async () => {
  const user = await getUser();
  return fileResponse(await createBackup(user!.id), `khata-backup-${today()}.json.gz`, "application/gzip");
});
