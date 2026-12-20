'use client';

/**
 * AI Workspace: where a finished build lives.
 *
 * - Assistant (left): the brief, measured facts, and a chat that edits the
 *   project through /api/creations/[id]/update.
 * - Preview: the app running in a WebContainer in the browser (sandbox), or
 *   on real infrastructure after "Go live", at desktop, tablet or phone size.
 * - Code: file tree and Monaco editor. Quality: the measured report.
 *   Console: the sandbox's output.
 * - Download as ZIP, Go live, Deploy, Monetize, and Upgrade for free previews.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import Link from 'next/link';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import type { WebContainer } from '@webcontainer/api';
import { LogoMark } from '@/components/brand/logo';
import QualityReportPanel from './quality-report-panel';
import type { QualityReport } from '@/lib/generation/quality-report';
import WebContainerManager from '@/lib/webcontainer-manager';
import { ActionRunner, type Action } from '@/lib/action-runner';
import { getNextJsTemplate, mergeWithTemplate } from '@/lib/templates';
import { sanitizeFilesForWebContainer } from '@/lib/webcontainer-utils';
import DeployModal from '@/components/DeployModal';
import MonetizeModal from '@/components/monetization/monetizeModal';
import { MiniSketch, appNameFrom } from '@/components/build/sketch-board';
import { AssistantPanel, type ChatMessage, type ChangedFile } from '@/components/workspace/assistant-panel';
import { FileTree, type FileNode } from '@/components/workspace/file-tree';
import { GoLiveModal } from '@/components/workspace/go-live-modal';
import { UpgradeModal, type UpgradeTier } from '@/components/workspace/upgrade-modal';
import { cn } from '@/lib/utils';

interface InitialFile {
  path: string;
  content: string;
  language: string;
}

interface PlanStep {
  title: string;
  description: string;
  [key: string]: unknown;
}

interface AIWorkspaceProps {
  plan: PlanStep[];
  projectName: string;
  /** The original prompt, shown as the brief. */
  prompt?: string;
  /** Open the Code view on this file. */
  initialFile?: string;
  jobId: string;
  initialFiles?: InitialFile[];
  generationMode?: 'PREVIEW' | 'PERSONAL' | 'SAAS' | 'SAAS_UPGRADE';
  qualityReport?: QualityReport | null;
}

type View = 'preview' | 'code' | 'quality' | 'console';
type Device = 'desktop' | 'tablet' | 'phone';
type PreviewMode = 'sandbox' | 'live';

const SERVER_CMD = 'npm run dev -- --port 3000 --hostname 0.0.0.0';

function detectLanguageFromPath(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() || '';
  const map: Record<string, string> = {
    ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript', mjs: 'javascript',
    json: 'json', css: 'css', md: 'markdown', html: 'html', prisma: 'prisma', yml: 'yaml', yaml: 'yaml', sql: 'sql',
  };
  return map[ext] || 'plaintext';
}

function toNode(path: string, content: string, language?: string): FileNode {
  return { name: path.split('/').pop() || path, path, content, language: language || detectLanguageFromPath(path) };
}

// Routes worth a shortcut in the preview, from the files that exist.
function detectRoutes(files: FileNode[]): Array<{ path: string; label: string }> {
  const patterns = [
    { re: /^app\/(\(app\)\/)?dashboard\/page\.tsx?$/, path: '/dashboard', label: 'App' },
    { re: /^app\/(\(marketing\)\/)?page\.tsx?$/, path: '/', label: 'Landing' },
    { re: /^app\/(\(marketing\)\/)?pricing\/page\.tsx?$/, path: '/pricing', label: 'Pricing' },
    { re: /^app\/(\(app\)\/)?settings\/page\.tsx?$/, path: '/settings', label: 'Settings' },
    { re: /^app\/(\(app\)\/)?billing\/page\.tsx?$/, path: '/billing', label: 'Billing' },
  ];
  const order = ['/dashboard', '/', '/pricing', '/settings', '/billing'];
  const found = new Map<string, string>();
  for (const f of files) for (const p of patterns) if (p.re.test(f.path)) found.set(p.path, p.label);
  return [...found].map(([path, label]) => ({ path, label })).sort((a, b) => order.indexOf(a.path) - order.indexOf(b.path));
}

export default function AIWorkspace({
  projectName,
  prompt = '',
  initialFile,
  jobId,
  initialFiles,
  generationMode = 'SAAS',
  qualityReport = null,
}: AIWorkspaceProps) {
  const appName = appNameFrom(prompt || projectName);
  const initialNodes = useMemo(
    () => (initialFiles ?? []).map((f) => toNode(f.path, f.content, f.language)),
    [initialFiles],
  );
  const routes = useMemo(() => detectRoutes(initialNodes), [initialNodes]);

  // ---------------------------------------------------------------- state
  const startFile = initialFile && initialNodes.some((f) => f.path === initialFile) ? initialFile : null;
  const [view, setView] = useState<View>(startFile ? 'code' : 'preview');
  const [assistantOpen, setAssistantOpen] = useState(true);
  const [files, setFiles] = useState<FileNode[]>(initialNodes);
  const [selectedPath, setSelectedPath] = useState<string | null>(
    startFile ?? (initialNodes.find((f) => f.path === 'app/page.tsx') ?? initialNodes[0])?.path ?? null,
  );
  const [changed, setChanged] = useState<Set<string>>(new Set());
  const [device, setDevice] = useState<Device>('desktop');
  const [previewRoute, setPreviewRoute] = useState(
    generationMode === 'PERSONAL' ? '/' : routes.find((r) => r.path === '/dashboard')?.path || '/',
  );
  const [sandboxUrl, setSandboxUrl] = useState('');
  const [sandboxIssue, setSandboxIssue] = useState<string | null>(null);
  const [isContainerReady, setIsContainerReady] = useState(false);
  const [terminal, setTerminal] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('sandbox');
  const [liveUrl, setLiveUrl] = useState<string | null>(null);
  const [frameKey, setFrameKey] = useState(0);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 0,
      role: 'assistant',
      content:
        generationMode === 'PREVIEW'
          ? `${appName} is ready. This free preview runs the whole interface with simulated APIs and sample data. Ask me for changes, or upgrade to rebuild it with real integrations.`
          : `${appName} is ready. The preview runs in your browser, with data and sign-in simulated. Ask me for changes here, or go live to set up the real thing.`,
    },
  ]);
  const [working, setWorking] = useState(false);

  const [goLiveOpen, setGoLiveOpen] = useState(false);
  const [goLiveKey, setGoLiveKey] = useState(0);
  const [deployOpen, setDeployOpen] = useState(false);
  const [monetizeOpen, setMonetizeOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [originalPrompt, setOriginalPrompt] = useState(prompt);

  const webContainerRef = useRef<WebContainer | null>(null);
  const actionRunnerRef = useRef<ActionRunner | null>(null);
  const startedRef = useRef(false);
  const terminalRef = useRef<HTMLDivElement>(null);

  const selectedFile = files.find((f) => f.path === selectedPath) ?? null;

  const log = useCallback((raw: string) => {
    // Drop terminal colour and cursor codes; skip lines that were only codes.
    const line = raw.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\r/g, '').trimEnd();
    // npm's spinner arrives as lines of a single - \ | or /.
    if (!line.trim() || /^\s*[-\\|/]\s*$/.test(line)) return;
    setTerminal((prev) => [...prev, line]);
    setTimeout(() => terminalRef.current?.scrollTo({ top: terminalRef.current.scrollHeight }), 0);
  }, []);

  // The assistant starts hidden on small screens, where it covers the preview.
  useEffect(() => {
    const id = setTimeout(() => {
      if (window.innerWidth < 1024) setAssistantOpen(false);
    }, 0);
    return () => clearTimeout(id);
  }, []);

  // Free previews need the prompt to rebuild; older pages didn't pass it.
  useEffect(() => {
    if (generationMode !== 'PREVIEW' || originalPrompt || !jobId) return;
    fetch(`/api/jobs/${jobId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.job?.prompt && setOriginalPrompt(d.job.prompt))
      .catch((error) => console.error('Failed to fetch original prompt:', error));
  }, [generationMode, jobId, originalPrompt]);

  // ------------------------------------------------- sandbox (WebContainer)
  useEffect(() => {
    // One attempt per page; edits are written into the running container.
    if (startedRef.current || initialNodes.length === 0) return;
    startedRef.current = true;

    (async () => {
      try {
        log('Starting the in-browser preview');
        if (!window.crossOriginIsolated) {
          log('This tab is not cross-origin isolated, which WebContainer needs.');
          setSandboxIssue('This browser tab can’t run the in-browser preview (it isn’t cross-origin isolated).');
          return;
        }
        const container = await WebContainerManager.boot();
        webContainerRef.current = container;
        actionRunnerRef.current = new ActionRunner(container, { onOutput: log });

        let allFiles = mergeWithTemplate(
          getNextJsTemplate(projectName),
          initialNodes.map((f) => ({ path: f.path, content: f.content })),
        );
        log('Preparing files for the browser');
        allFiles = await sanitizeFilesForWebContainer(allFiles);

        const actions: Action[] = allFiles.map((file) => ({ type: 'file', filePath: file.path, content: file.content }));
        // --legacy-peer-deps so a peer conflict doesn't stop the install.
        actions.push({ type: 'shell', content: 'npm install --legacy-peer-deps --no-fund --no-audit' });
        actions.push({ type: 'start', content: SERVER_CMD });

        log('Installing packages and starting Next.js (30–60 seconds the first time)');
        container.on('server-ready', (port: number, url: string) => {
          log(`Ready on port ${port}`);
          log('Sandbox: some packages are swapped for browser-friendly ones, and data and sign-in are simulated.');
          setSandboxUrl(url);
          setIsContainerReady(true);
        });
        await actionRunnerRef.current.runActions(actions);
      } catch (error) {
        console.error('WebContainer error:', error);
        log(`Error: ${error}`);
        setSandboxIssue('The in-browser preview couldn’t start. This happens with some browsers and dependencies.');
      }
    })();
  }, [initialNodes, projectName, log]);

  const writeToContainer = useCallback(
    async (path: string, content: string) => {
      const fs = webContainerRef.current?.fs;
      if (!fs || !isContainerReady) return;
      try {
        const dir = path.split('/').slice(0, -1).join('/');
        if (dir) await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(path, content);
      } catch (error) {
        console.error('File write error:', error);
      }
    },
    [isContainerReady],
  );

  // ------------------------------------------------------------- handlers
  const handleEditorChange = (value: string | undefined) => {
    if (!selectedFile || value === undefined) return;
    setFiles((prev) => prev.map((f) => (f.path === selectedFile.path ? { ...f, content: value } : f)));
    writeToContainer(selectedFile.path, value);
  };

  const openFile = (path: string) => {
    setSelectedPath(path);
    setChanged((prev) => {
      const next = new Set(prev);
      next.delete(path);
      return next;
    });
    setView('code');
    if (window.innerWidth < 1024) setAssistantOpen(false);
  };

  const sendChange = async (text: string) => {
    const id = Date.now();
    setMessages((m) => [...m, { id, role: 'user', content: text }]);
    setWorking(true);
    try {
      const response = await fetch(`/api/creations/${jobId}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: text }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || data.error || 'That change couldn’t be made.');

      const updates: (ChangedFile & { content?: string })[] = data.updatedFiles ?? [];
      setFiles((prev) => {
        const byPath = new Map(prev.map((f) => [f.path, f]));
        for (const u of updates) if (typeof u.content === 'string') byPath.set(u.path, toNode(u.path, u.content));
        return [...byPath.values()].sort((a, b) => a.path.localeCompare(b.path));
      });
      setChanged((prev) => new Set([...prev, ...updates.map((u) => u.path)]));
      for (const u of updates) {
        if (typeof u.content === 'string') {
          writeToContainer(u.path, u.content);
          log(`${u.action === 'created' ? 'Created' : 'Edited'} ${u.path}`);
        }
      }
      setMessages((m) => [
        ...m,
        {
          id: id + 1,
          role: 'assistant',
          content: data.summary || `Changed ${updates.length} ${updates.length === 1 ? 'file' : 'files'}.`,
          files: updates.map(({ path, action, reason }) => ({ path, action, reason })),
        },
      ]);
    } catch (error) {
      setMessages((m) => [
        ...m,
        { id: id + 1, role: 'assistant', content: error instanceof Error ? error.message : 'Something went wrong.', error: true },
      ]);
    } finally {
      setWorking(false);
    }
  };

  const handleDownload = async () => {
    const zip = new JSZip();
    files.forEach((file) => zip.file(file.path, file.content));
    zip.file(
      'README.md',
      `# ${projectName}\n\nGenerated by AutoForge\n\n## Setup\n\n1. Install dependencies: \`npm install\`\n2. Set up environment variables (see .env.example)\n3. Run development server: \`npm run dev\`\n\n## Environment Variables\n\nThis app uses:\n- Clerk for authentication\n- Supabase for database\n- Stripe for payments (optional)\n\nSee .env.example for required variables.`,
    );
    zip.file(
      '.env.example',
      `# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=

# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Stripe (optional)
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
`,
    );
    const blob = await zip.generateAsync({ type: 'blob' });
    saveAs(blob, `${projectName.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.zip`);
    log('Project downloaded');
  };

  const showingLive = previewMode === 'live' && !!liveUrl;
  const baseUrl = showingLive ? liveUrl! : sandboxUrl;
  const fullUrl = baseUrl ? `${baseUrl}${previewRoute}` : '';

  const handleCopyUrl = () => {
    if (!fullUrl) return;
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleRestart = async () => {
    if (!actionRunnerRef.current) {
      setFrameKey((k) => k + 1);
      return;
    }
    log('Restarting the server');
    setSandboxUrl('');
    await actionRunnerRef.current.restartServer(SERVER_CMD);
  };

  const handleGoLiveSuccess = useCallback(
    (url: string) => {
      setLiveUrl(url);
      setPreviewMode('live');
      log(`Live at ${url}`);
    },
    [log],
  );

  const handleUpgrade = async (tier: UpgradeTier) => {
    if (!originalPrompt) {
      log('Error: could not find the original prompt');
      return;
    }
    setUpgradeOpen(false);
    log(`Rebuilding for production (${tier})`);
    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: originalPrompt, mode: tier }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to upgrade');
      window.location.href = `/generate/progress/${data.jobId}`;
    } catch (error) {
      log(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const openGoLive = () => {
    setGoLiveKey((k) => k + 1);
    setGoLiveOpen(true);
  };

  // Measured facts for the brief card.
  const facts = useMemo(() => {
    const out: { label: string; tone?: 'good' | 'warn' }[] = [{ label: `${files.length} files` }];
    if (qualityReport) {
      const { validation, placeholders } = qualityReport.measured;
      out.push({ label: `${validation.errors} validation ${validation.errors === 1 ? 'error' : 'errors'}`, tone: validation.errors ? 'warn' : 'good' });
      out.push({ label: `${placeholders.count} ${placeholders.count === 1 ? 'placeholder' : 'placeholders'}`, tone: placeholders.count ? 'warn' : 'good' });
    }
    return out;
  }, [files.length, qualityReport]);

  const modeChip =
    generationMode === 'PREVIEW'
      ? { dot: 'bg-ember', label: 'Free preview' }
      : liveUrl
        ? { dot: 'bg-mint', label: 'Live' }
        : { dot: 'bg-sun', label: 'Sandbox' };

  // ----------------------------------------------------------------- render
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-canvas text-ink">
      {/* Top bar */}
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-canvas px-3 md:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Link href="/dashboard" aria-label="Dashboard" className="grid size-7 shrink-0 place-items-center rounded-lg bg-ink text-canvas">
            <LogoMark className="size-4" />
          </Link>
          <span className="hidden text-ink-4 sm:inline">/</span>
          <span className="hidden truncate text-sm font-medium sm:inline" title={appName}>{appName}</span>
          <span className="hidden shrink-0 items-center gap-1.5 rounded-md border border-line px-1.5 py-0.5 text-[11px] text-ink-3 sm:inline-flex">
            <span className={cn('size-1.5 rounded-full', modeChip.dot)} />
            {modeChip.label}
          </span>
          {!assistantOpen && (
            <button onClick={() => setAssistantOpen(true)} className="ml-1 shrink-0 text-xs text-ink-3 hover:text-ink">
              <span className="sm:hidden">Ask</span>
              <span className="hidden sm:inline">Assistant</span>
            </button>
          )}
        </div>

        <nav className="flex shrink-0 items-center rounded-lg border border-line bg-surface-2 p-0.5" aria-label="Views">
          {(['preview', 'code', 'quality', 'console'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              aria-current={view === v ? 'page' : undefined}
              className={cn(
                'h-7 rounded-md px-2 text-xs capitalize transition-colors sm:px-2.5 md:px-3',
                view === v ? 'bg-surface text-ink shadow-[var(--shadow-soft)]' : 'text-ink-3 hover:text-ink',
                v === 'console' && 'hidden sm:block',
              )}
            >
              {v}
            </button>
          ))}
        </nav>

        <div className="flex flex-1 items-center justify-end gap-1.5">
          <button onClick={handleDownload} className="hidden h-8 rounded-lg px-3 text-xs text-ink-3 hover:bg-surface-2 hover:text-ink md:block">
            Download
          </button>
          {generationMode === 'PREVIEW' ? (
            <button onClick={() => setUpgradeOpen(true)} className="h-8 rounded-lg bg-ember px-3.5 text-xs font-medium text-white hover:opacity-90">
              Upgrade
            </button>
          ) : !liveUrl ? (
            <button onClick={openGoLive} className="h-8 rounded-lg bg-ember px-3.5 text-xs font-medium text-white hover:opacity-90">
              Go live
            </button>
          ) : (
            <>
              <button onClick={() => setDeployOpen(true)} className="h-8 rounded-lg border border-line-strong px-3 text-xs hover:border-ink-4">
                Deploy
              </button>
              <button onClick={() => setMonetizeOpen(true)} className="h-8 rounded-lg bg-ember px-3.5 text-xs font-medium text-white hover:opacity-90">
                Monetize
              </button>
            </>
          )}
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        {/* Assistant */}
        {assistantOpen && (
          <aside className="absolute inset-0 z-30 w-full border-r border-line sm:w-[380px] lg:static lg:z-auto lg:w-[360px] lg:shrink-0 xl:w-[380px]">
            <AssistantPanel
              prompt={prompt}
              facts={facts}
              messages={messages}
              working={working}
              onSend={sendChange}
              onOpenFile={openFile}
              onOpenQuality={() => setView('quality')}
              onHide={() => setAssistantOpen(false)}
            />
          </aside>
        )}

        {/* Main */}
        <main className="flex min-w-0 flex-1 flex-col">
          {view === 'preview' && (
            <>
              <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line bg-surface px-3">
                {routes.length > 1 && (
                  <div className="hidden items-center gap-0.5 md:flex">
                    {routes.map((r) => (
                      <button
                        key={r.path}
                        onClick={() => setPreviewRoute(r.path)}
                        className={cn('h-7 rounded-md px-2.5 text-xs', previewRoute === r.path ? 'bg-surface-2 text-ink' : 'text-ink-3 hover:text-ink')}
                      >
                        {r.label}
                      </button>
                    ))}
                    <span className="mx-1 h-4 w-px bg-line" />
                  </div>
                )}

                <div className="flex h-7 min-w-0 flex-1 items-center gap-2 rounded-md border border-line bg-canvas px-2.5">
                  <span className={cn('size-1.5 shrink-0 rounded-full', showingLive ? 'bg-mint' : sandboxUrl ? 'bg-sun' : 'bg-ink-4')} />
                  <span className="truncate font-mono text-[11px] text-ink-3">
                    {fullUrl ? (
                      <>
                        <span className="text-ink-4">{baseUrl.replace(/^https?:\/\//, '')}</span>
                        <span className="text-ink">{previewRoute}</span>
                      </>
                    ) : (
                      'starting…'
                    )}
                  </span>
                </div>

                {liveUrl && (
                  <div className="flex items-center rounded-md border border-line p-0.5 text-[11px]">
                    {(['sandbox', 'live'] as const).map((m) => (
                      <button
                        key={m}
                        onClick={() => setPreviewMode(m)}
                        className={cn('h-6 rounded px-2 capitalize', previewMode === m ? 'bg-surface-2 text-ink' : 'text-ink-3')}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}

                <div className="hidden items-center rounded-md border border-line p-0.5 text-[11px] sm:flex" role="radiogroup" aria-label="Preview size">
                  {(['desktop', 'tablet', 'phone'] as const).map((d) => (
                    <button
                      key={d}
                      role="radio"
                      aria-checked={device === d}
                      onClick={() => setDevice(d)}
                      className={cn('h-6 rounded px-2 capitalize', device === d ? 'bg-surface-2 text-ink' : 'text-ink-3 hover:text-ink')}
                    >
                      {d}
                    </button>
                  ))}
                </div>

                <div className="flex items-center text-xs">
                  <button onClick={handleCopyUrl} disabled={!fullUrl} className="h-7 rounded-md px-2 text-ink-3 hover:text-ink disabled:opacity-40">
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  {fullUrl ? (
                    <a href={fullUrl} target="_blank" rel="noopener noreferrer" className="h-7 rounded-md px-2 leading-7 text-ink-3 hover:text-ink">
                      Open
                    </a>
                  ) : null}
                  <button onClick={handleRestart} className="hidden h-7 rounded-md px-2 text-ink-3 hover:text-ink md:block">
                    Restart
                  </button>
                </div>
              </div>

              <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-sunken bg-grid-faint p-3 md:p-5">
                <div
                  className={cn(
                    'relative flex h-full flex-col overflow-hidden border border-line-strong bg-surface shadow-[var(--shadow-lift)] transition-[width] duration-500',
                    device === 'desktop' && 'w-full rounded-xl',
                    device === 'tablet' && 'w-[820px] max-w-full rounded-2xl',
                    device === 'phone' && 'h-[min(780px,100%)] w-[390px] max-w-full rounded-[28px]',
                  )}
                >
                  {fullUrl ? (
                    <iframe
                      key={`${previewMode}-${previewRoute}-${frameKey}`}
                      src={fullUrl}
                      title={`${appName} preview`}
                      className="h-full w-full border-0 bg-white"
                      sandbox="allow-forms allow-modals allow-popups allow-presentation allow-same-origin allow-scripts"
                      allow={showingLive ? undefined : 'cross-origin-isolated'}
                    />
                  ) : sandboxIssue ? (
                    <div className="grid h-full place-items-center p-8 text-center">
                      <div className="max-w-sm">
                        <p className="font-display text-3xl italic leading-tight">The preview can&apos;t run here.</p>
                        <p className="mt-3 text-sm text-ink-3">{sandboxIssue}</p>
                        <p className="mt-1 text-sm text-ink-3">The code is fine. You can still edit it, go live, or run it on your machine.</p>
                        <div className="mt-6 flex justify-center gap-2">
                          {generationMode !== 'PREVIEW' && !liveUrl && (
                            <button onClick={openGoLive} className="h-9 rounded-lg bg-ember px-4 text-sm font-medium text-white hover:opacity-90">Go live</button>
                          )}
                          <button onClick={handleDownload} className="h-9 rounded-lg border border-line-strong px-4 text-sm hover:border-ink-4">Download code</button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="relative grid h-full place-items-center overflow-hidden p-8">
                      <MiniSketch prompt={prompt || projectName} state="filled" className="pointer-events-none absolute inset-6 opacity-40" />
                      <div className="relative max-w-sm rounded-xl border border-line bg-surface/95 p-5 text-center shadow-[var(--shadow-soft)]">
                        <p className="flex items-center justify-center gap-2 text-sm font-medium">
                          <span className="size-1.5 animate-pulse rounded-full bg-ember" />
                          Starting the preview
                        </p>
                        <p className="mt-1 text-xs text-ink-3">Installing packages takes 30–60 seconds the first time.</p>
                        {terminal.length > 0 && (
                          <div className="mt-4 space-y-0.5 text-left font-mono text-[11px] text-ink-4">
                            {terminal.slice(-3).map((line, i) => (
                              <p key={`${terminal.length}-${i}`} className="truncate">{line}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {view === 'code' && (
            <div className="flex min-h-0 flex-1 bg-[#12110f]">
              <div className="hidden w-60 shrink-0 overflow-y-auto border-r border-white/10 bg-[#161512] sm:block">
                <p className="px-4 pb-1 pt-3 text-[11px] text-[#7d776c]">{files.length} files</p>
                <FileTree files={files} selected={selectedPath} onSelect={(f) => openFile(f.path)} highlight={changed} />
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex h-9 shrink-0 items-center justify-between border-b border-white/10 px-4 font-mono text-[11px] text-[#b3ada2]">
                  <span className="truncate">{selectedFile?.path ?? 'No file selected'}</span>
                  {selectedFile && <span className="text-[#7d776c]">{selectedFile.language}</span>}
                </div>
                <div className="min-h-0 flex-1">
                  {selectedFile ? (
                    <Editor
                      height="100%"
                      path={selectedFile.path}
                      language={selectedFile.language}
                      value={selectedFile.content}
                      onChange={handleEditorChange}
                      theme="vs-dark"
                      options={{
                        minimap: { enabled: false },
                        fontSize: 13,
                        lineNumbers: 'on',
                        scrollBeyondLastLine: false,
                        wordWrap: 'on',
                        padding: { top: 16 },
                        automaticLayout: true,
                      }}
                    />
                  ) : (
                    <div className="grid h-full place-items-center text-sm text-[#7d776c]">Pick a file on the left.</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {view === 'quality' && (
            <div className="min-h-0 flex-1">
              <QualityReportPanel report={qualityReport} />
            </div>
          )}

          {view === 'console' && (
            <div ref={terminalRef} className="min-h-0 flex-1 overflow-y-auto bg-[#12110f] p-4 font-mono text-xs leading-relaxed">
              {terminal.length === 0 ? (
                <p className="text-[#7d776c]">Output from the preview appears here.</p>
              ) : (
                terminal.map((line, i) => (
                  <p key={i} className="flex gap-4 whitespace-pre-wrap text-[#d6d0c4]">
                    <span className="w-8 shrink-0 select-none text-right text-[#5c574f]">{i + 1}</span>
                    <span className="min-w-0">{line}</span>
                  </p>
                ))
              )}
            </div>
          )}
        </main>
      </div>

      <GoLiveModal key={goLiveKey} isOpen={goLiveOpen} onClose={() => setGoLiveOpen(false)} jobId={jobId} appName={appName} onSuccess={handleGoLiveSuccess} />
      <DeployModal
        isOpen={deployOpen}
        onClose={() => setDeployOpen(false)}
        jobId={jobId}
        appName={projectName}
        onDeploySuccess={(url: string) => log(`Deployed to ${url}`)}
      />
      <MonetizeModal isOpen={monetizeOpen} onClose={() => setMonetizeOpen(false)} generationJobId={jobId} appName={projectName} />
      <UpgradeModal isOpen={upgradeOpen} onClose={() => setUpgradeOpen(false)} appName={appName} onUpgrade={handleUpgrade} />
    </div>
  );
}
