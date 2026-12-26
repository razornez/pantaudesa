import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation.node");
  }
}

// Reports errors thrown while rendering pages. API routes report through handleApiError.
export const onRequestError = Sentry.captureRequestError;
