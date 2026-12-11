/**
 * Energy spends are atomic: parallel requests cannot take more units than
 * the daily limit allows.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const dir = mkdtempSync(path.join(tmpdir(), "dhirise-energy-"));
process.env.DHIRISE_DATA_DIR = dir;

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("JsonRepository.spendEnergy", () => {
  it("allows at most `limit` spends under parallel calls", async () => {
    const { JsonRepository } = await import("@/db/json-repository");
    const repo = new JsonRepository();
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, index) =>
        repo.spendEnergy(
          {
            id: `e${index}`,
            userId: "race-user",
            documentId: null,
            reason: "plan",
            refId: `plan-${index}`,
            usedOn: "2030-01-01",
            createdAt: new Date().toISOString(),
          },
          3,
        ),
      ),
    );
    expect(results.filter((result) => result.spent)).toHaveLength(3);
    expect(await repo.listEnergy("race-user", "2030-01-01")).toHaveLength(3);
  });
});
