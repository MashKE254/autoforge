'use client';

/**
 * Shows a generation's QualityReport: what was measured, what the AI review
 * passes reported, and what was not checked. No overall score on purpose.
 */
import type { CountBySeverity, QualityReport } from '@/lib/generation/quality-report';

function formatCounts(counts: CountBySeverity): string {
  const entries = Object.entries(counts).filter(([, n]) => n > 0);
  if (entries.length === 0) return 'none reported';
  return entries.map(([severity, n]) => `${n} ${severity}`).join(', ');
}

function Row({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2 last:border-0">
      <span className="text-ink-3">{label}</span>
      <span className="text-right font-mono text-ink">{value}</span>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {note && <p className="mt-1 text-xs text-ink-4">{note}</p>}
      <div className="mt-3 text-[13px]">{children}</div>
    </section>
  );
}

function Figure({ label, value, warn }: { label: string; value: string | number; warn?: boolean }) {
  return (
    <div className="bg-surface p-4">
      <p className="text-xs text-ink-4">{label}</p>
      <p className={`mt-1.5 font-mono text-2xl tabular-nums tracking-tight ${warn ? 'text-sun' : 'text-ink'}`}>{value}</p>
    </div>
  );
}

export default function QualityReportPanel({ report }: { report: QualityReport | null }) {
  if (!report) {
    return (
      <div className="grid h-full place-items-center p-6 text-center">
        <div className="max-w-sm">
          <p className="font-display text-2xl italic">No report for this build.</p>
          <p className="mt-2 text-sm text-ink-3">Apps generated before quality reports were added don&apos;t have one.</p>
        </div>
      </div>
    );
  }

  const { measured, aiReview, notMeasured } = report;
  const { validation, placeholders, tests } = measured;

  return (
    <div className="h-full overflow-y-auto bg-canvas">
      <div className="mx-auto max-w-3xl space-y-4 px-6 py-8 text-sm">
      <div>
        <h2 className="text-2xl font-semibold tracking-[-0.03em]">Quality</h2>
        <p className="mt-1 text-sm text-ink-3">What was checked when the build finished. No overall score: just the counts.</p>
      </div>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-4">
        <Figure label="Validation errors" value={validation.errors} warn={validation.errors > 0} />
        <Figure label="Warnings" value={validation.warnings} />
        <Figure label="Placeholders left" value={placeholders.count} warn={placeholders.count > 0} />
        <Figure label="Test files" value={tests.testFiles} />
      </div>
      <Section
        title="Measured"
        note={`Static checks run on all ${measured.files} files when generation finished.`}
      >
        <Row label="Validation errors" value={validation.errors} />
        <Row label="Validation warnings" value={validation.warnings} />
        {Object.entries(validation.byCheck).map(([check, counts]) => (
          <Row key={check} label={`  ${check}`} value={`${counts.errors} errors, ${counts.warnings} warnings`} />
        ))}
        <Row label="Placeholder markers (TODO, FIXME, not implemented)" value={placeholders.count} />
        <Row label="Test files" value={tests.testFiles} />
        <Row
          label="Source files with a matching test file"
          value={`${tests.sourceFilesWithTestFile} of ${tests.sourceFiles}`}
        />
        {[...validation.examples, ...placeholders.examples].length > 0 && (
          <ul className="mt-3 space-y-1 font-mono text-[11px] text-ink-3">
            {[...validation.examples, ...placeholders.examples].map((ex, i) => (
              <li key={i}>
                {ex.file}
                {ex.line ? `:${ex.line}` : ''}: {ex.message}
              </li>
            ))}
          </ul>
        )}
      </Section>

      {aiReview && (
        <Section title="AI review" note={aiReview.note}>
          {aiReview.security && (
            <Row
              label="Security findings"
              value={`${formatCounts(aiReview.security.findings)}; ${aiReview.security.filesRewritten} files rewritten`}
            />
          )}
          {aiReview.accessibility && (
            <Row
              label="Accessibility findings"
              value={`${formatCounts(aiReview.accessibility.findings)}; ${aiReview.accessibility.filesRewritten} files rewritten`}
            />
          )}
          {aiReview.codeReview && <Row label="Code review findings" value={formatCounts(aiReview.codeReview.findings)} />}
          {aiReview.completeness && (
            <Row label="Completeness findings" value={formatCounts(aiReview.completeness.findings)} />
          )}
          {aiReview.performance && (
            <Row
              label="Performance suggestions applied"
              value={`${aiReview.performance.suggestionsApplied}; ${aiReview.performance.filesRewritten} files rewritten`}
            />
          )}
          {aiReview.typeSafety && (
            <Row
              label="Type-safety files added"
              value={`${aiReview.typeSafety.routersAdded} routers, ${aiReview.typeSafety.schemasAdded} schemas`}
            />
          )}
          {aiReview.tests && <Row label="Test files written by AI" value={aiReview.tests.testFilesAdded} />}
        </Section>
      )}

      <Section title="Not measured">
        <ul className="list-disc pl-4 space-y-1 text-ink-3">
          {notMeasured.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Section>
      </div>
    </div>
  );
}
