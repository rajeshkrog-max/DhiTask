/**
 * Ingestion test set runner: `pnpm eval`.
 *
 * Runs every sample PDF in eval/fixtures through the real pipeline
 * (server/ai/ingest.ts, the same code students get) with the AI key from
 * .env.local, scores each result (eval/score.ts) and writes:
 *   eval/results/latest.md    table for humans
 *   eval/results/latest.json  full detail
 * If eval/baseline.json exists, any sample whose score drops by more than
 * 5 points is reported as a regression and the run fails.
 *
 *   pnpm eval                         run all samples
 *   EVAL_ONLY=physics pnpm eval       run samples whose name contains "physics"
 *   EVAL_SAVE_BASELINE=1 pnpm eval    also save this run as the new baseline
 *
 * Costs a few rupees per full run with gpt-4o-mini. Needs OPENAI_API_KEY or
 * OPENROUTER_API_KEY; without one the run is skipped.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { scoreSample, type Expectation, type SampleScore } from "./score";

vi.mock("server-only", () => ({}));

// Load .env.local / .env the way Next does (only keys not already set).
for (const file of [".env.local", ".env"]) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (match && !process.env[match[1]!]) process.env[match[1]!] = match[2]!.replace(/^["']|["']$/g, "");
  }
}

const root = path.resolve(__dirname);
const manifest = JSON.parse(readFileSync(path.join(root, "fixtures/manifest.json"), "utf8")) as { fixtures: Record<string, Expectation> };
const only = process.env.EVAL_ONLY;
const names = Object.keys(manifest.fixtures).filter((name) => !only || name.includes(only));
const hasKey = Boolean(process.env.OPENAI_API_KEY || process.env.OPENROUTER_API_KEY);

describe.skipIf(!hasKey)("ingestion test set", () => {
  it(
    "scores every sample and has no regressions",
    async () => {
      const { ingestPdf, modelName } = await import("@/server/ai/ingest");
      const missingFiles = names.filter((name) => !readdirSync(path.join(root, "fixtures")).includes(`${name}.pdf`));
      expect(missingFiles).toEqual([]);

      const scores: SampleScore[] = [];
      for (const name of names) {
        const expectation = manifest.fixtures[name]!;
        const bytes = new Uint8Array(readFileSync(path.join(root, "fixtures", `${name}.pdf`)));
        const result = await ingestPdf(bytes, expectation.examTrack);
        const score = result.ok ? scoreSample(name, expectation, result.built?.topics ?? null, result.report) : scoreSample(name, expectation, null, null);
        scores.push(score);
        console.log(`${name.padEnd(34)} ${String(score.score).padStart(3)}/100  ${score.topics.length} topics, ${score.questions} questions${score.lost.length ? `  · ${score.lost[0]}` : ""}`);
      }

      const baselinePath = path.join(root, "baseline.json");
      const baseline = existsSync(baselinePath) ? (JSON.parse(readFileSync(baselinePath, "utf8")) as { scores: SampleScore[] }) : null;
      const regressions = scores
        .map((score) => ({ score, before: baseline?.scores.find((item) => item.name === score.name)?.score }))
        .filter((row) => row.before !== undefined && row.score.score < row.before - 5);

      const average = Math.round(scores.reduce((sum, score) => sum + score.score, 0) / Math.max(1, scores.length));
      const run = { createdAt: new Date().toISOString(), model: modelName(), average, scores };
      const results = path.join(root, "results");
      mkdirSync(results, { recursive: true });
      writeFileSync(path.join(results, "latest.json"), JSON.stringify(run, null, 2));
      writeFileSync(path.join(results, `${run.createdAt.replace(/[:.]/g, "-")}.json`), JSON.stringify(run, null, 2));
      const rows = scores.map((score) => {
        const before = baseline?.scores.find((item) => item.name === score.name)?.score;
        const delta = before === undefined ? "" : ` (${score.score - before >= 0 ? "+" : ""}${score.score - before})`;
        return `| ${score.name} | ${score.score}${delta} | ${score.topics.length} | ${score.questions} | ${score.gatePassRate === null ? "–" : `${Math.round(score.gatePassRate * 100)}%`} | ${score.ocrPages} | ${score.lost.join("; ") || "–"} |`;
      });
      writeFileSync(
        path.join(results, "latest.md"),
        [
          `# Ingestion test set — ${run.createdAt}`,
          "",
          `Model: ${run.model ?? "none"} · Average score: **${average}/100**${baseline ? ` · Baseline average: ${Math.round(baseline.scores.reduce((s, x) => s + x.score, 0) / baseline.scores.length)}` : ""}`,
          "",
          "| Sample | Score | Topics | Questions | Gate pass | OCR pages | Points lost for |",
          "| --- | --- | --- | --- | --- | --- | --- |",
          ...rows,
          "",
          regressions.length ? `**Regressions:** ${regressions.map((row) => `${row.score.name} ${row.before} → ${row.score.score}`).join(", ")}` : "No regressions.",
        ].join("\n"),
      );
      if (process.env.EVAL_SAVE_BASELINE === "1") writeFileSync(baselinePath, JSON.stringify(run, null, 2));
      console.log(`\nAverage ${average}/100. Report: eval/results/latest.md`);

      expect(regressions.map((row) => `${row.score.name}: ${row.before} → ${row.score.score}`)).toEqual([]);
    },
    30 * 60_000,
  );
});

describe.skipIf(hasKey)("ingestion test set (no AI key)", () => {
  it("is skipped without OPENAI_API_KEY or OPENROUTER_API_KEY", () => {
    console.log("Set OPENAI_API_KEY in .env.local to run the ingestion test set.");
  });
});
