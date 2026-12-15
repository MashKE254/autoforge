/**
 * POST /api/generate: start a generation job.
 *
 * Creates the GenerationJob row and returns its id at once; the client
 * follows progress at /generate/progress/[jobId]. The work itself is
 * `runGenerationJob` (src/lib/generation/run-job.ts), run by the Trigger.dev
 * task `generate-app` when TRIGGER_SECRET_KEY is set, or in this process
 * after the response otherwise.
 *
 * Body: { prompt: string, mode?: AUTO | PREVIEW | PERSONAL | SINGLE_USER | SAAS,
 *         generatorType?: bolt | saas | workflow | agent | api | orchestrated }
 */
import { NextRequest, NextResponse, after } from 'next/server';
import { getServerSession } from 'next-auth';
import { tasks } from '@trigger.dev/sdk';
import { authOptions } from '../auth/[...nextauth]/route';
import { prisma } from '@/lib/prisma';
import {
  GENERATION_MODES,
  GENERATOR_TYPES,
  type GeneratorType,
  type RequestedMode,
} from '@/lib/generation/unified-generator';
import { runGenerationJob, type GenerationJobInput } from '@/lib/generation/run-job';
import type { generateApp } from '@/trigger';

// In-process runs keep the function alive after the response. Long
// multi-agent runs need the Trigger.dev path instead.
export const maxDuration = 300;

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  const mode = body?.mode ?? 'AUTO';
  const generatorType = body?.generatorType || undefined;

  if (prompt.length < 3) {
    return NextResponse.json({ error: 'Valid prompt is required (minimum 3 characters)' }, { status: 400 });
  }
  if (!isOneOf<RequestedMode>(GENERATION_MODES, mode)) {
    return NextResponse.json({ error: `Invalid mode. Must be one of: ${GENERATION_MODES.join(', ')}` }, { status: 400 });
  }
  if (generatorType !== undefined && !isOneOf<GeneratorType>(GENERATOR_TYPES, generatorType)) {
    return NextResponse.json(
      { error: `Invalid generator type. Must be one of: ${GENERATOR_TYPES.join(', ')}` },
      { status: 400 }
    );
  }

  try {
    const user = await prisma.user.upsert({
      where: { email: session.user.email },
      update: {},
      create: {
        email: session.user.email,
        name: session.user.name || null,
        image: session.user.image || null,
      },
    });

    // The same prompt already running for this user: follow that job.
    const existingJob = await prisma.generationJob.findFirst({
      where: { userId: user.id, prompt, status: { in: ['RUNNING', 'PENDING'] } },
      orderBy: { createdAt: 'desc' },
    });
    if (existingJob) {
      return NextResponse.json({ success: true, jobId: existingJob.id, isDuplicate: true });
    }

    const job = await prisma.generationJob.create({
      data: {
        userId: user.id,
        prompt,
        status: 'RUNNING',
        // AUTO is replaced by the mode the generator picks when the job ends.
        ...(mode !== 'AUTO' ? { generationMode: mode } : {}),
        generationStartedAt: new Date(),
      },
    });

    // Two requests that passed the check above at the same moment: keep the
    // oldest job and drop the others.
    const concurrent = await prisma.generationJob.findMany({
      where: {
        userId: user.id,
        prompt,
        status: { in: ['RUNNING', 'PENDING'] },
        createdAt: { gte: new Date(Date.now() - 5000) },
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    if (concurrent.length > 1 && concurrent[0].id !== job.id) {
      await prisma.generationJob.delete({ where: { id: job.id } }).catch(() => undefined);
      return NextResponse.json({ success: true, jobId: concurrent[0].id, isDuplicate: true });
    }

    const input: GenerationJobInput = { jobId: job.id, prompt, mode, generatorType };

    if (process.env.TRIGGER_SECRET_KEY) {
      try {
        await tasks.trigger<typeof generateApp>('generate-app', input, {
          tags: [`job_${job.id}`],
        });
      } catch (error) {
        // Left RUNNING, the job would block retries of this prompt as a duplicate.
        await prisma.generationJob
          .update({
            where: { id: job.id },
            data: {
              status: 'FAILED',
              errorLog: `Could not start generation: ${error instanceof Error ? error.message : 'unknown error'}`,
              generationCompletedAt: new Date(),
            },
          })
          .catch((dbError) => console.error('Failed to mark job as failed:', dbError));
        throw error;
      }
    } else {
      after(() => runGenerationJob(input));
    }

    return NextResponse.json({ success: true, jobId: job.id });
  } catch (error) {
    console.error('Failed to start generation:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to start generation' },
      { status: 500 }
    );
  }
}
