// A working token-radar-01 entry (Node 22, standard library only).
//
// The program reads the sealed snapshot from /input/snapshot.json (or --input <file|dir>), scores every
// pre-token protocol with the model in lib/model.ts, writes the ranked board to /output/board.json, and
// copies this repository's dashboard/ and screenshots/ to /output. Last, it writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library.
//
// The dashboard is a static page, no framework and no network: dashboard/index.html, dashboard/app.css
// and dashboard/app.js read /output/data.js, which this program writes from the same board. A starting
// point, not a winner: it covers the watchlist, states the model and gives every protocol a farm plan.
// Change the model, the page or the plan; keep the gate's shape.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
//
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const inputArg = process.argv[2] === '--input' ? process.argv[3] : process.argv[2];

function resolveInput(arg: string | undefined): string {
  if (!arg) return join(here, '..', 'input', 'snapshot.json');
  if (existsSync(arg) && statSync(arg).isDirectory()) return join(arg, 'snapshot.json');
  return arg;
}

const inputFile = resolveInput(inputArg);
const snapshotText = readFileSync(inputFile, 'utf8');
const snapshot = parseSnapshot(snapshotText);
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue) throw new Error(`board rejected: ${issue}`);

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'board.json'), JSON.stringify(board, null, 2) + '\n');
writeFileSync(join(outputDir, 'data.js'), dataScript(radar));

const dashboardSource = join(here, 'dashboard');
for (const entry of readdirSync(dashboardSource)) {
  copyFileSync(join(dashboardSource, entry), join(outputDir, 'dashboard', entry));
}
const screenshotSource = join(here, 'screenshots');
const screenshotTarget = join(outputDir, 'screenshots');
mkdirSync(screenshotTarget, { recursive: true });
for (const entry of readdirSync(screenshotSource)) {
  copyFileSync(join(screenshotSource, entry), join(screenshotTarget, entry));
}

const dossier = buildDossier({
  snapshot,
  board,
  dashboardDir: join(outputDir, 'dashboard'),
  screenshotDir: screenshotTarget,
});
writeFileSync(join(outputDir, 'dossier.json'), JSON.stringify(dossier, null, 2) + '\n');
console.log(`wrote ${board.length} rows to ${outputDir}`);
