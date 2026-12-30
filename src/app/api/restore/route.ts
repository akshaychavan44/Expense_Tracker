import { guarded } from "@/server/api";
import { restoreBackup } from "@/server/backup";

export const POST = guarded(async (request) =>
  Response.json({ ok: true, ...(await restoreBackup(new Uint8Array(await request.arrayBuffer()))) }),
);
