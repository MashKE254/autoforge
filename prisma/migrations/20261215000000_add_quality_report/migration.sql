-- Measured quality checks for a generation (see src/lib/generation/quality-report.ts)
ALTER TABLE "GenerationJob" ADD COLUMN "qualityReport" JSONB;
