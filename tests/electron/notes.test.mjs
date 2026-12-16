import { before, after, describe, test } from 'node:test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, rm } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import electron from 'electron';
import { build } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));
const run = promisify(execFile);
const concurrency = Math.min(4, Math.max(1, Math.floor(availableParallelism() / 2)));
describe('Electron', { concurrency }, () => {
  let temp, outDir;

  before(async () => {
    temp = await mkdtemp(join(tmpdir(), 'moment-notes-'));
    outDir = join(temp, 'renderer');
    // CI runs tests before the release build. Never reuse or overwrite dist.
    await build({ root, logLevel: 'error', build: { outDir, emptyOutDir: false } });
  });

  after(() => temp && rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));

  for (const [scenario, title] of [
    ['dark', 'page emoji, search, hierarchy and reset in dark mode'],
    ['light', 'page emoji and keyboard controls in a narrow light window'],
    ['commands', 'database slash commands and links to child pages'],
    ['properties', 'database property creation, cancellation, deletion and undo'],
  ]) {
    test(title, async () => {
      const profile = await mkdtemp(join(temp, 'profile-'));
      const env = { ...process.env };
      delete env.ELECTRON_RUN_AS_NODE;
      const { stdout } = await run(electron, [
        join(import.meta.dirname, 'notes.cjs'), profile, outDir, scenario,
      ], { cwd: root, env, timeout: 60000, windowsHide: true });
      if (!stdout.includes('PASS ' + scenario)) throw new Error('Electron exited before completing ' + scenario);
    });
  }
});
