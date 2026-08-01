# vbench-ts

Cosine scoring benchmark for small vector sets. Reads JSONL records, scores every
vector against a deterministic query, and reports p50/p95 latency over N passes.

## Quick start

```sh
node --experimental-strip-types src/cli.ts vectors.jsonl --iters 200 --top 3
```

Sample output:

```
vectors 4 dim 3 iters 200
p50 0.021ms p95 0.038ms
alpha 0.9812
beta 0.7341
gamma 0.5120
```

## Input format

One JSON object per line; blank lines and `#` comments are skipped.

```json
{"id": "alpha", "values": [0.9, 0.1, 0.0]}
{"id": "beta", "values": [0.4, 0.5, 0.1]}
```

Every record must share the same dimension. A mismatch aborts the run with exit
code 1 and names the offending id.

## Options

| Flag | Default | Meaning |
| --- | --- | --- |
| `--iters N` | `200` | Timed scoring passes |
| `--top K` | `5` | Rows kept in the ranking |
| `--json` | off | Emit the full result as JSON |

Exit codes: `0` success, `1` input or runtime error, `2` bad arguments.

## How it works

- The query vector comes from a small LCG seeded with a fixed constant, so two
  runs over the same data are directly comparable.
- Each pass scores all records with cosine similarity and sorts by score,
  breaking ties on id before slicing to `--top`.
- Ten warmup passes run before timing; per-pass wall-clock samples feed the
  percentile helper.
- Percentiles use the nearest-rank method over the sorted sample array.

## Project layout

- `src/vectors.ts` — JSONL parsing, record validation, dimension checks
- `src/score.ts` — dot product, cosine, seeded query, percentile, ranking
- `src/cli.ts` — argument parsing, benchmark loop, report formatting
- `tests/score.test.ts` — unit tests for scoring, parsing and flags

## Development

```sh
node --experimental-strip-types --test tests/
```

No npm dependencies; Node 22 built-ins only. The code is erasable TypeScript, so
it runs directly under `--experimental-strip-types` without a build step.

## Limitations

Single-threaded and fully in-memory. The latency numbers are wall-clock samples
from one process, useful for relative comparisons rather than absolute
throughput claims.

Released under the MIT license.
