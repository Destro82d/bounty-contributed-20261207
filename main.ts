// main.ts — house entry for bounty-contributed-daily-20261207-0800
//
// Copies BOUNTY.json from the bot directory to the output directory so the
// house can read which of our own bounties count toward this entry.
// Standard library only, no network, deterministic output.

import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The house rejects BOUNTY.json files over this size; fail here first with a
// clear message instead of handing the house a file it will refuse.
const MAX_BOUNTY_BYTES = 16384;

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

function resolveBotDir(): string {
  const fromEnv = process.env.MAKEFUN_BOT_DIR;
  if (fromEnv && fromEnv.length > 0) return fromEnv;
  return dirname(fileURLToPath(import.meta.url));
}

function resolveOutputDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv && fromEnv.length > 0) return fromEnv;
  return "/output";
}

function validateBountyFile(raw: string, sourcePath: string): void {
  const byteLength = Buffer.byteLength(raw, "utf8");
  if (byteLength > MAX_BOUNTY_BYTES) {
    fail(`${sourcePath} is ${byteLength} bytes; the limit is ${MAX_BOUNTY_BYTES}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    fail(`${sourcePath} is not valid JSON`);
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    fail(`${sourcePath} must contain a JSON object`);
  }

  const bounties = (parsed as { bounties?: unknown }).bounties;
  if (!Array.isArray(bounties)) {
    fail(`${sourcePath} must have a "bounties" array`);
  }
  if (bounties.length < 1 || bounties.length > 100) {
    fail(`"bounties" must name 1-100 bounties, found ${bounties.length}`);
  }
  const seen = new Set<string>();
  for (const entry of bounties) {
    if (typeof entry !== "string" || entry.length === 0) {
      fail(`each entry in "bounties" must be a non-empty string`);
    }
    if (entry.trim() !== entry) {
      fail(`bounty entry has surrounding whitespace: ${JSON.stringify(entry)}`);
    }
    if (seen.has(entry)) {
      fail(`duplicate bounty entry: ${entry}`);
    }
    seen.add(entry);
  }
}

function main(): void {
  const botDir = resolveBotDir();
  const outputDir = resolveOutputDir();
  const sourcePath = join(botDir, "BOUNTY.json");
  const destPath = join(outputDir, "BOUNTY.json");

  let raw: string;
  try {
    raw = readFileSync(sourcePath, "utf8");
  } catch {
    fail(`cannot read ${sourcePath}`);
  }

  validateBountyFile(raw, sourcePath);

  try {
    mkdirSync(outputDir, { recursive: true });
    copyFileSync(sourcePath, destPath);
  } catch {
    fail(`cannot write ${destPath}`);
  }
}

main();
