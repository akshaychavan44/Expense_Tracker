import { today } from "@/lib/dates";
import { fileResponse, guarded } from "@/server/api";
import { createExcel } from "@/server/excel";

export const POST = guarded(async () =>
  fileResponse(
    await createExcel(),
    `khata-${today()}.xlsx`,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ),
);
