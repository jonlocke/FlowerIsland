// [WORK-180] Prints the player feedback saved by the dev server
// (feedback/feedback.jsonl) so the developers can read it. Same spirit as
// Demolish's `npm run feedback`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../feedback/feedback.jsonl', import.meta.url));
if (!fs.existsSync(file)) {
  console.log('No feedback saved yet.');
  process.exit(0);
}
for (const line of fs.readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
  const f = JSON.parse(line);
  console.log(f.timestamp, f.category, f.name || 'Anonymous', f.contact || '-', '\n', f.message, '\n');
}