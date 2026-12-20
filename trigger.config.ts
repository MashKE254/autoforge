import { defineConfig } from "@trigger.dev/sdk";

export default defineConfig({
  // Your project ID from Trigger.dev dashboard
  project: "proj_mnfxitvmyngjnqkeypsx",
  
  // Where to find your trigger jobs
  dirs: ["./src/trigger"],
  
  // Runtime configuration
  runtime: "node",
  
  // Logging level (use "debug" for troubleshooting)
  logLevel: "info",
  
  // Retry configuration
  retries: {
    enabledInDev: true,
    default: {
      maxAttempts: 3,
      minTimeoutInMs: 1000,
      maxTimeoutInMs: 10000,
      factor: 2,
    },
  },
  
  // Default maximum run duration in seconds; generate-app sets its own.
  maxDuration: 300,
});