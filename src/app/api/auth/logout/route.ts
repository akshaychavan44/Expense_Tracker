import { z } from "zod";
import { handler } from "@/server/api";
import { logOut } from "@/server/auth";

export const POST = handler(z.object({}), () => logOut());
