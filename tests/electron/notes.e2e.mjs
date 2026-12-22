import { before, after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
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
    ...(process.env.MOMENT_CAPTURE_APP==='1' ? [['docs','documentation screenshots']] : []),
    ...(process.env.MOMENT_BENCH_RULES==='1' ? [['category-bench','category classification benchmark']] : []),
    ['offer-empty','rule offer skips empty profiles'],
    ['offer-manual','rule offer protects manually selected default and non-default categories'],
    ['offer-off','rule offer waits for activation and dismissal keeps rules across restart'],
    ['offer-inactive','rule offer ignores inactive rules and previews zero matches safely'],
    ['favorite-backup','widget favorite order survives .moment import and Electron restart'],
    ['shortcuts','shortcuts grouped add card, favorites, search and deletion across restart'],
    ['offer-manager','rule offer and global switch sync between category manager and settings'],
    ['offer-batch','rule offer handles a category batch once and preserves priority and manual assignments'],
    ['category-rules','category rules creation, preview, manual pinning and cascading deletion'],
    ['language-backup', 'language backup matrix, attachment integrity, cancellation and old files'],
    ['outline-menu', 'page options stay above the sticky outline and release it on close'],
    ['language-markdown', 'language Markdown import and export with multilingual text'],
    ['language', 'language selection, calendar, settings, notes and restart'],
    ['startup', 'startup switch reads, toggles, refreshes and handles blocked registration'],
    ['reminder', 'reminder popup themes, preview, stacked cards, snooze and dismiss'],
    ['category-visibility','category visibility hides schedules and tasks and restores them after restart'],
    ['category-scroll', 'calendar category list scrolls without a visible scrollbar or moving controls'],
    ['all-day-resize', 'all-day resize handles, live preview, cancel, move and reload'],
    ['task-menu','sidebar context menu for today, TODO, completed and recurring items'],
    ['todo-history', 'TODO completion, undo, search and virtual history'],
    ['completion', 'backup completion for calendar events and TODOs'],
    ['widget-create', 'widget create, context edit and confirmed deletion of single and recurring tasks'],
    ['widget-fold', 'widget fold button stays anchored above and below the calendar'],
    ['outlook', 'Outlook sync, read-only schedule, local edits and disconnect'],
    ['lazy', 'lazy pages read only the active document, including after a restart'],
    ['finder', 'finder skips note bodies and virtualizes async matches'],
    ['move-pages', 'sidebar drag across parents, cancel, prevent cycles and reload'],
    ['virtual', 'virtual sidebar scroll, collapse, open, reorder and search'],
    ['home-accent', 'home circle follows accent and fixed theme survives restart'],
    ['note-colors', 'note text colors stay legible across themes'],
    ['dark', 'page emoji, search, hierarchy and reset in dark mode'],
    ['light', 'page emoji and keyboard controls in a narrow light window'],
    ['checklist', 'checklist transfer on hover and in batches, completion and reload'],
    ['fresh-callout', 'fresh callout first line keeps shortcuts, slash commands and pasted blocks inside'],
    ['callout', 'callout holds nested blocks after insertion and reload'],
    ['commands', 'database slash commands and links to child pages'],
    ['warning', 'warning dialog shows subtree, cancels safely and allows undo'],
    ['properties', 'database property creation, cancellation, deletion and undo'],
  ]) {
    test(title, async context => {
      const samples=scenario==='category-bench' ? [[1000,10],[10000,10],[10000,100],[10000,500]] : [[0,0]];
      for (const [size,count] of samples) {
        const results=[];
        for(let trial=0;trial<(size?3:1);trial++){
          await runScenario(size,count,results);
        }
        if(size) context.diagnostic(JSON.stringify({size,count,results}));
      }
      async function runScenario(size,count,results){
        const profile = await mkdtemp(join(temp, 'profile-'));
        const env = { ...process.env, BENCH_SIZE:String(size), BENCH_RULES:String(count) };
        delete env.ELECTRON_RUN_AS_NODE;
        const { stdout } = await run(electron, [
          join(import.meta.dirname, 'notes.cjs'), profile, outDir, scenario,
        ], { cwd: root, env, timeout: 60000, windowsHide: true });
        if (scenario==='favorite-backup') {
          const restarted=await run(electron,[
            join(import.meta.dirname,'notes.cjs'),profile,outDir,'favorite-restart',
          ],{cwd:root,env,timeout:60000,windowsHide:true});
          assert.ok(restarted.stdout.includes('PASS favorite-restart'));
        }
        if(size) results.push(JSON.parse(stdout.match(/^BENCH (.+)$/m)[1]));
        if (scenario==='language-backup') {
          const status=JSON.parse(stdout.match(/^STATUS (.+)$/m)[1]);
          for (const [key,label] of [['stale','backup result updates or clears on language change'],['cancelled','cancelled export clears pending status']]) {
            await context.test(label,()=>assert.deepEqual(status[key],[]));
          }
        }
        if (!stdout.includes('PASS ' + scenario)) throw new Error('Electron exited before completing ' + scenario);
      }
    });
  }
});
