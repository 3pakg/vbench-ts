import assert from "node:assert/strict";
import test from "node:test";

import { parseArgs } from "../src/cli.ts";

test("rejects zero iterations", () => {
  assert.throws(() => parseArgs(["vectors.jsonl", "--iters", "0"]), /positive integer/);
});

test("rejects a non-numeric top", () => {
  assert.throws(() => parseArgs(["vectors.jsonl", "--top", "two"]), /positive integer/);
});

test("rejects unknown flags", () => {
  assert.throws(() => parseArgs(["vectors.jsonl", "--nope"]), /unknown flag/);
});

test("rejects a missing value", () => {
  assert.throws(() => parseArgs(["vectors.jsonl", "--iters"]), /requires a value/);
});
