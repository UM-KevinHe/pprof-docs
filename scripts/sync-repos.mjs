// Fetch the three source repositories at the commits pinned in repos.json (SYNC_LATEST=1: each branch head instead).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { repos, repoPath } from './lib.mjs';

const git = (args, cwd) => execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim();
for (const r of repos) {
  const dir = repoPath(r.name);
  if (!existsSync(join(dir, '.git'))) {
    mkdirSync(dir, { recursive: true });
    git(['init', '-q'], dir);
    git(['remote', 'add', 'origin', r.url], dir);
  }
  const ref = process.env.SYNC_LATEST ? r.branch : r.commit;
  git(['fetch', '-q', '--depth', '1', 'origin', ref], dir);
  git(['checkout', '-q', '--force', 'FETCH_HEAD'], dir);
  console.log(`${r.name.padEnd(12)} ${git(['rev-parse', '--short', 'HEAD'], dir)}  (${process.env.SYNC_LATEST ? r.branch + ' head' : 'pinned'})`);
}
