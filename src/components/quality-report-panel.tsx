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
    <div className="flex justify-between gap-4 py-1.5 border-b border-white/5 last:border-0">
      <span className="text-gray-400">{label}</span>
      <span className="text-gray-200 text-right">{value}</span>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      {note && <p className="mt-1 text-xs text-gray-500">{note}</p>}
      <div className="mt-3 text-xs">{children}</div>
    </section>
  );
}

export default function QualityReportPanel({ report }: { report: QualityReport | null }) {
  if (!report) {
    return (
      <div className="p-6 text-sm text-gray-400">
        No quality report for this generation. Apps generated before reports were added have none.
      </div>
    );
  }

  const { measured, aiReview, notMeasured } = report;
  const { validation, placeholders, tests } = measured;

  return (
    <div className="h-full overflow-y-auto p-6 space-y-4 text-sm">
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
          <ul className="mt-3 space-y-1 font-mono text-[11px] text-gray-400">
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
        <ul className="list-disc pl-4 space-y-1 text-gray-400">
          {notMeasured.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
