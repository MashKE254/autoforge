'use client';

import { cn } from '@/lib/utils';

export interface FileNode {
  name: string;
  path: string;
  content: string;
  language: string;
}

/** Files grouped by folder, for the dark code view. */
export function FileTree({
  files,
  selected,
  onSelect,
  highlight,
}: {
  files: FileNode[];
  selected: string | null;
  onSelect: (file: FileNode) => void;
  /** Paths changed by the assistant, marked until opened. */
  highlight?: Set<string>;
}) {
  const groups = new Map<string, FileNode[]>();
  for (const f of files) {
    const slash = f.path.lastIndexOf('/');
    const folder = slash === -1 ? '' : f.path.slice(0, slash);
    groups.set(folder, [...(groups.get(folder) ?? []), f]);
  }
  const folders = [...groups.keys()].sort();

  return (
    <nav className="py-2 font-mono text-[12px]" aria-label="Files">
      {folders.map((folder) => (
        <div key={folder || '/'} className="mb-2">
          {folder && <p className="truncate px-4 py-1 text-[11px] text-[#7d776c]">{folder}/</p>}
          {groups.get(folder)!.sort((a, b) => a.name.localeCompare(b.name)).map((f) => (
            <button
              key={f.path}
              onClick={() => onSelect(f)}
              title={f.path}
              className={cn(
                'flex w-full items-center justify-between gap-2 py-1 pr-3 text-left transition-colors',
                folder ? 'pl-7' : 'pl-4',
                selected === f.path ? 'bg-white/10 text-[#f4f1ea]' : 'text-[#b3ada2] hover:bg-white/5 hover:text-[#f4f1ea]',
              )}
            >
              <span className="truncate">{f.name}</span>
              {highlight?.has(f.path) && <span className="size-1.5 shrink-0 rounded-full bg-[#ff6a2b]" aria-label="changed" />}
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}
