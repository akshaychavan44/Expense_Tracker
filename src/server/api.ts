import "server-only";
import { z } from "zod";
import { getUser } from "./auth";
import { AppError } from "./errors";

function fail(error: AppError) {
  return Response.json(
    { error: { code: error.code, message: error.message, ...error.details } },
    { status: error.status },
  );
}

function checkOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) {
    throw new AppError(403, "bad_origin", "This request did not come from the app.");
  }
}

/** Shared steps of every API route: same-site check, login check, errors. */
export function guarded<Params = unknown>(
  run: (request: Request, params: Params) => Promise<Response>,
  options: { public?: boolean } = {},
) {
  return async (request: Request, context: { params: Promise<Params> }) => {
    try {
      checkOrigin(request);
      if (!options.public && !(await getUser())) {
        throw new AppError(401, "logged_out", "You are logged out. Log in and try again.");
      }
      return await run(request, await context.params);
    } catch (error) {
      if (error instanceof AppError) return fail(error);
      console.error(error);
      return fail(new AppError(500, "server", "Something went wrong on our side. Try again."));
    }
  };
}

/** Sends a file in pieces: Vercel refuses whole responses above 4.5 MB. */
export function fileResponse(bytes: Uint8Array<ArrayBuffer>, name: string, type: string): Response {
  return new Response(new Blob([bytes]).stream(), {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}

/** A route that takes checked JSON and answers with JSON. */
export function handler<Schema extends z.ZodType, Params = unknown>(
  schema: Schema,
  run: (input: z.output<Schema>, params: Params) => Promise<object | void>,
  options: { public?: boolean } = {},
) {
  return guarded<Params>(async (request, params) => {
    const body: unknown = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new AppError(400, "invalid", issue.message, { field: issue.path.join(".") });
    }
    const result = await run(parsed.data, params);
    return Response.json({ ok: true, ...result });
  }, options);
}

const uuid = z.uuid();
export function entryId(params: { id: string }): string {
  if (!uuid.safeParse(params.id).success) throw new AppError(404, "not_found", "This entry does not exist.");
  return params.id;
}
