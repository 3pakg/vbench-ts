import assert from "node:assert/strict";
import test from "node:test";

import { cosine, dot, makeQuery, percentile, rankByScore } from "../src/score.ts";
import { assertSameDimension, parseStream, VectorFormatError } from "../src/vectors.ts";
import { parseArgs } from "../src/cli.ts";

test("dot multiplies matching components", () => {
  assert.equal(dot([1, 2, 3], [4, 5, 6]), 32);
});

test("cosine handles identical and orthogonal vectors", () => {
  assert.equal(cosine([1, 0], [1, 0]), 1);
  assert.equal(cosine([1, 0], [0, 1]), 0);
});

test("cosine returns zero for a zero vector", () => {
  assert.equal(cosine([0, 0], [3, 4]), 0);
});

test("cosine rejects dimension mismatch", () => {
  assert.throws(() => cosine([1, 2], [1, 2, 3]), /dimension mismatch/);
});

test("makeQuery is deterministic per seed", () => {
  assert.deepEqual(makeQuery(4, 7), makeQuery(4, 7));
  assert.notDeepEqual(makeQuery(4, 7), makeQuery(4, 8));
  assert.equal(makeQuery(4, 7).length, 4);
});

test("percentile uses nearest rank", () => {
  const samples = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.equal(percentile(samples, 50), 50);
  assert.equal(percentile(samples, 95), 95);
  assert.equal(percentile([], 95), 0);
});

test("rankByScore sorts descending and breaks ties on id", () => {
  const records = [
    { id: "beta", values: [1, 0] },
    { id: "alpha", values: [1, 0] },
    { id: "gamma", values: [0, 1] },
  ];
  const ranked = rankByScore(records, [1, 0], 2);
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].id, "alpha");
  assert.equal(ranked[1].id, "beta");
});

test("parseStream skips blank lines and comments", () => {
  const text = "{\"id\":\"a\",\"values\":[1,2]}\n\n# note\n{\"id\":\"b\",\"values\":[3,4]}\n";
  const records = parseStream(text);
  assert.equal(records.length, 2);
  assert.equal(records[1].id, "b");
});

test("parseStream reports bad json with a line number", () => {
  assert.throws(() => parseStream("{oops}"), (error: unknown) => {
    assert.ok(error instanceof VectorFormatError);
    assert.match(error.message, /line 1/);
    return true;
  });
});

test("assertSameDimension flags ragged input", () => {
  assert.equal(assertSameDimension([{ id: "a", values: [1, 2] }]), 2);
  assert.throws(
    () =>
      assertSameDimension([
        { id: "a", values: [1, 2] },
        { id: "b", values: [1, 2, 3] },
      ]),
    /expected 2/,
  );
});

test("parseArgs applies defaults", () => {
  const options = parseArgs(["vectors.jsonl"]);
  assert.equal(options.iters, 200);
  assert.equal(options.top, 5);
  assert.equal(options.json, false);
});

test("parseArgs reads flags in any order", () => {
  const options = parseArgs(["--json", "--top", "2", "v.jsonl", "--iters", "10"]);
  assert.equal(options.path, "v.jsonl");
  assert.equal(options.iters, 10);
  assert.equal(options.top, 2);
  assert.equal(options.json, true);
});
