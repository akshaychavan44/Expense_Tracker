/** A problem the person can understand and act on. Anything else is a real fault. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: Record<string, string> = {},
  ) {
    super(message);
  }
}

export const notFound = () =>
  new AppError(404, "not_found", "This entry no longer exists. It may have been deleted.");
