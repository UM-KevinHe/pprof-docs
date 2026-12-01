// Regenerate everything under generated/ from the synced repositories.
import { execFileSync } from 'node:child_process';
const node = (s) => execFileSync(process.execPath, [`scripts/${s}`], { stdio: 'inherit' });
for (const s of ['gen-parity.mjs', 'gen-tolerances.mjs', 'gen-api-r.mjs', 'gen-api-scala.mjs', 'gen-algorithms.mjs']) node(s);
execFileSync(process.platform === 'win32' ? 'python' : 'python3', ['scripts/gen-api-python.py'], { stdio: 'inherit' });
node('gen-index.mjs');
