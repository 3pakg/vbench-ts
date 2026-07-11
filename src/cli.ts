import { performance } from "node:perf_hooks";

import { loadVectors, VectorFormatError, type VectorRecord } from "./vectors.ts";
import { makeQuery, percentile, rankByScore, type Scored } from "./score.ts";

export interface Options {
  path: string;
  iters: number;
  top: number;
  json: boolean;
}

export interface BenchResult {
  vectors: number;
  dimension: number;
  iters: number;
  p50: number;
  p95: number;
  top: Scored[];
}

const USAGE = "usage: vbench <vectors.jsonl> [--iters N] [--top K] [--json]";
const QUERY_SEED = 9017793;

export function parseArgs(argv: string[]): Options {
  const options: Options = { path: "", iters: 200, top: 5, json: false };
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") {
      options.json = true;
    } else if (arg === "--iters" || arg === "--top") {
      const raw = argv[i + 1];
      if (raw === undefined) {
        throw new Error(`${arg} requires a value`);
      }
      const parsed = Number.parseInt(raw, 10);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`${arg} must be a positive integer`);
      }
      if (arg === "--iters") {
        options.iters = parsed;
      } else {
        options.top = parsed;
      }
      i += 1;
    } else if (arg.startsWith("-")) {
      throw new Error(`unknown flag: ${arg}`);
    } else {
      positional.push(arg);
    }
  }
  if (positional.length !== 1) {
    throw new Error(USAGE);
  }
  options.path = positional[0];
  return options;
}

export function benchmark(records: VectorRecord[], options: Options): BenchResult {
  const dimension = records[0].values.length;
  const query = makeQuery(dimension, QUERY_SEED);
  for (let i = 0; i < Math.min(options.iters, 10); i += 1) {
    rankByScore(records, query, options.top);
  }
  const samples: number[] = [];
  let ranking: Scored[] = [];
  for (let i = 0; i < options.iters; i += 1) {
    const start = performance.now();
    ranking = rankByScore(records, query, options.top);
    samples.push(performance.now() - start);
  }
  return {
    vectors: records.length,
    dimension,
    iters: options.iters,
    p50: percentile(samples, 50),
    p95: percentile(samples, 95),
    top: ranking,
  };
}

export function formatReport(result: BenchResult): string {
  const lines = [
    `vectors ${result.vectors} dim ${result.dimension} iters ${result.iters}`,
    `p50 ${result.p50.toFixed(3)}ms p95 ${result.p95.toFixed(3)}ms`,
  ];
  for (const row of result.top) {
    lines.push(`${row.id} ${row.score.toFixed(4)}`);
  }
  return lines.join("\n");
}

export async function main(argv: string[]): Promise<number> {
  let options: Options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
  try {
    const records = await loadVectors(options.path);
    const result = benchmark(records, options);
    if (options.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(formatReport(result));
    }
    return 0;
  } catch (error) {
    if (error instanceof VectorFormatError) {
      console.error(`input error: ${error.message}`);
      return 1;
    }
    console.error(`run error: ${(error as Error).message}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
