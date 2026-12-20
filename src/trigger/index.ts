/**
 * Trigger.dev tasks.
 *
 * `generate-app` runs a generation job in the background. The API route
 * (src/app/api/generate/route.ts) triggers it when TRIGGER_SECRET_KEY is
 * set; without it the route runs the same job in-process.
 */
import { task, logger } from "@trigger.dev/sdk";
import { runGenerationJob, type GenerationJobInput } from "@/lib/generation/run-job";

export const generateApp = task({
  id: "generate-app",
  // A failed run has already marked the job FAILED; retrying would bill a
  // second full generation, so the user retries from the UI instead.
  retry: { maxAttempts: 1 },
  maxDuration: 3600,
  run: async (payload: GenerationJobInput) => {
    logger.info("Starting generation", { jobId: payload.jobId, mode: payload.mode });
    const output = await runGenerationJob(payload);
    if (!output.success) {
      logger.error("Generation failed", { jobId: payload.jobId, error: output.error });
    }
    return output;
  },
});
