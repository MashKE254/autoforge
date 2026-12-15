/**
 * Old workspace URL, kept so existing links keep working.
 */
import { redirect } from 'next/navigation';

interface PageProps {
  params: Promise<{ jobId: string }>;
}

export default async function LegacyWorkspaceRedirect({ params }: PageProps) {
  const { jobId } = await params;
  redirect(`/generate/result/${jobId}`);
}
