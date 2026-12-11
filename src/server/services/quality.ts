/**
 * Quality numbers (docs/QUALITY.md, step 4).
 *
 * Responsibility: aggregate what happened to uploads and questions over a
 * window, so the team reviews patterns weekly instead of checking PDFs by
 * hand. Only counts — no student ids, names or content leave this function.
 *
 * Sources: documents.build_report (written by every upload) and
 * question_reports (the "Report" button).
 */
import "server-only";

import { getRepository } from "@/db";
import type { QuestionReportRecord } from "@/db/records";

type GateNumbers = { questionsIn?: number; kept?: number; fixed?: number; dropped?: number; unreviewed?: number; issues?: Record<string, number> };

export type QualitySummary = {
  windowDays: number;
  uploads: { total: number; ai: number; rules: number; withOcr: number; ocrPages: number; garbledPages: number };
  perUpload: { avgTopics: number; avgQuestions: number; avgSeconds: number };
  gate: { questionsIn: number; kept: number; fixed: number; dropped: number; unreviewed: number; passRate: number | null; topIssues: { issue: string; count: number }[] };
  reports: { total: number; byReason: Record<string, number>; perHundredQuestions: number | null };
};

const round = (value: number, digits = 1) => Math.round(value * 10 ** digits) / 10 ** digits;

export function summarise(
  documents: { createdAt: string; buildReport: Record<string, unknown> | null }[],
  reports: Pick<QuestionReportRecord, "reason" | "createdAt">[],
  windowDays: number,
  now = new Date(),
): QualitySummary {
  const since = new Date(now.getTime() - windowDays * 86_400_000).toISOString();
  const recent = documents.filter((doc) => doc.createdAt >= since && doc.buildReport);
  const builds = recent.map((doc) => doc.buildReport as Record<string, unknown>);
  const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);

  const ai = builds.filter((report) => report.builtWith === "ai");
  const gate = { questionsIn: 0, kept: 0, fixed: 0, dropped: 0, unreviewed: 0 };
  const issues: Record<string, number> = {};
  for (const report of ai) {
    const numbers = (report.gate ?? {}) as GateNumbers;
    gate.questionsIn += num(numbers.questionsIn);
    gate.kept += num(numbers.kept);
    gate.fixed += num(numbers.fixed);
    gate.dropped += num(numbers.dropped);
    gate.unreviewed += num(numbers.unreviewed);
    for (const [issue, value] of Object.entries(numbers.issues ?? {})) issues[issue] = (issues[issue] ?? 0) + num(value);
  }

  const recentReports = reports.filter((report) => report.createdAt >= since);
  const byReason: Record<string, number> = {};
  for (const report of recentReports) byReason[report.reason] = (byReason[report.reason] ?? 0) + 1;
  const questionsServed = builds.reduce((sum, report) => sum + num(report.questions), 0);
  const total = builds.length || 1;

  return {
    windowDays,
    uploads: {
      total: builds.length,
      ai: ai.length,
      rules: builds.length - ai.length,
      withOcr: builds.filter((report) => num(report.ocrPages) > 0).length,
      ocrPages: builds.reduce((sum, report) => sum + num(report.ocrPages), 0),
      garbledPages: builds.reduce((sum, report) => sum + num(report.garbledPages), 0),
    },
    perUpload: {
      avgTopics: round(builds.reduce((sum, report) => sum + num(report.topics), 0) / total),
      avgQuestions: round(questionsServed / total),
      avgSeconds: round(builds.reduce((sum, report) => sum + num(report.durationMs), 0) / total / 1000),
    },
    gate: {
      ...gate,
      passRate: gate.questionsIn ? round((gate.kept + gate.fixed) / gate.questionsIn, 3) : null,
      topIssues: Object.entries(issues)
        .map(([issue, count]) => ({ issue, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
    },
    reports: {
      total: recentReports.length,
      byReason,
      perHundredQuestions: questionsServed ? round((recentReports.length / questionsServed) * 100, 2) : null,
    },
  };
}

export async function qualitySummary(windowDays: number): Promise<QualitySummary> {
  const repo = await getRepository();
  const [documents, reports] = await Promise.all([repo.listAllDocumentReports(), repo.listAllQuestionReports()]);
  return summarise(documents, reports, windowDays);
}
