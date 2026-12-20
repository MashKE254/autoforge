/**
 * Quick Publish Card
 *
 * Shows on generation completion - allows immediate publishing
 * without needing to open preview first
 */

'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

import PublishToManagedModal from './PublishToManagedModal';

interface QuickPublishCardProps {
  generationJobId: string;
  projectName: string;
}

export default function QuickPublishCard({
  generationJobId,
  projectName,
}: QuickPublishCardProps) {
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);

  return (
    <>
      <Card className="border-sky bg-ember">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sky">
            Ready to Go Live?
          </CardTitle>
          <CardDescription>
            Deploy your app to production in 30 seconds - no configuration needed!
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 text-sm">
            <div className="flex items-center gap-2 text-ink-4">
              <span>Multi-tenant database (isolated schema)</span>
            </div>
            <div className="flex items-center gap-2 text-ink-4">
              <span>AI API proxy (no API keys needed)</span>
            </div>
            <div className="flex items-center gap-2 text-ink-4">
              <span>Custom subdomain (*.autoforge.app)</span>
            </div>
            <div className="flex items-center gap-2 text-ink-4">
              <span>Automatic SSL & deployment</span>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              onClick={() => setIsPublishModalOpen(true)}
              className="flex-1 bg-sky hover:bg-sky/85 text-white"
            >
              Publish to AutoForge
            </Button>
          </div>

          <div className="flex items-start gap-2 p-3 bg-sun border border-sun rounded-lg">
            <p className="text-xs text-sun">
              <strong>No setup required!</strong> Your app will be live with a working database and AI features in under a minute.
            </p>
          </div>
        </CardContent>
      </Card>

      <PublishToManagedModal
        isOpen={isPublishModalOpen}
        onClose={() => setIsPublishModalOpen(false)}
        generationJobId={generationJobId}
        projectName={projectName}
      />
    </>
  );
}
