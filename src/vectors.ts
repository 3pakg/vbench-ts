import { readFile } from "node:fs/promises";

export interface VectorRecord {
  id: string;
  values: number[];
}

export class VectorFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VectorFormatError";
  }
}

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export function parseRecord(line: string, lineNo: number): VectorRecord {
  let raw: unknown;
  try {
    raw = JSON.parse(line);
  } catch {
    throw new VectorFormatError(`line ${lineNo}: not valid JSON`);
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new VectorFormatError(`line ${lineNo}: expected an object`);
  }
  const record = raw as Record<string, unknown>;
  if (typeof record.id !== "string" || record.id.length === 0) {
    throw new VectorFormatError(`line ${lineNo}: missing string id`);
  }
  if (!Array.isArray(record.values) || record.values.length === 0) {
    throw new VectorFormatError(`line ${lineNo}: missing values array`);
  }
  if (!record.values.every(isFiniteNumber)) {
    throw new VectorFormatError(`line ${lineNo}: non-numeric component`);
  }
  return { id: record.id, values: record.values as number[] };
}

export function parseStream(text: string): VectorRecord[] {
  const records: VectorRecord[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (line.length === 0 || line.startsWith("#")) {
      continue;
    }
    records.push(parseRecord(line, i + 1));
  }
  return records;
}

export function assertSameDimension(records: VectorRecord[]): number {
  if (records.length === 0) {
    throw new VectorFormatError("no vectors found");
  }
  const dimension = records[0].values.length;
  for (const record of records) {
    if (record.values.length !== dimension) {
      throw new VectorFormatError(
        `record ${record.id} has dimension ${record.values.length}, expected ${dimension}`,
      );
    }
  }
  return dimension;
}

export async function loadVectors(path: string): Promise<VectorRecord[]> {
  const text = await readFile(path, "utf8");
  const records = parseStream(text);
  assertSameDimension(records);
  return records;
}
