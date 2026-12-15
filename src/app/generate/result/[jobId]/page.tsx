/**
 * Generation Result Page
 * 
 * File: src/app/generate/result/[jobId]/page.tsx
 * 
 * Shows the AI Workspace with generated files
 */

import { notFound, redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { prisma } from '@/lib/prisma';
import AIWorkspace from '@/components/ai-workspace';
import type { QualityReport } from '@/lib/generation/quality-report';

interface PageProps {
  params: Promise<{ jobId: string }>;
  searchParams: Promise<{ file?: string | string[] }>;
}

interface PlanStep {
  title: string;
  description: string;
  [key: string]: unknown;
}

export default async function ResultPage({ params, searchParams }: PageProps) {
  const { jobId } = await params;
  // ?file=path opens the workspace on that file (links from the app details page).
  const { file } = await searchParams;

  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    redirect(`/login?from=/generate/result/${jobId}`);
  }

  // Fetch the job only if it belongs to the signed-in user
  const job = await prisma.generationJob.findFirst({
    where: { id: jobId, user: { email: session.user.email } },
    include: {
      files: {
        orderBy: { path: 'asc' },
      },
    },
  });

  if (!job) {
    notFound();
  }
  if (job.status !== 'COMPLETED') {
    redirect(`/generate/progress/${jobId}`);
  }

  // Transform files
  const initialFiles = job.files.map((file) => ({
    path: file.path,
    content: file.content,
    language: file.language || 'plaintext',
  }));

  // Parse plan if available
  let plan: PlanStep[] = [];
  if (job.blueprint) {
    try {
      const blueprint = JSON.parse(job.blueprint as string);
      plan = blueprint.plan || [];
    } catch {
      plan = [];
    }
  }

  // Generate project name from prompt
  const projectName = job.prompt
    .slice(0, 50)
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .trim() || 'Generated App';

  return (
    <AIWorkspace
      plan={plan}
      projectName={projectName}
      prompt={job.prompt}
      initialFile={typeof file === 'string' ? file : undefined}
      jobId={jobId}
      initialFiles={initialFiles}
      generationMode={job.generationMode === 'SINGLE_USER' ? 'PERSONAL' : job.generationMode}
      qualityReport={job.qualityReport as QualityReport | null}
    />
  );
}