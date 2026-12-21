import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Run the real query functions with stand-ins for the Outlook COM collection.
// Never invoke the application bootstrap or access the signed-in calendar.
function query(scenario) {
  const source = readFileSync(new URL('../../src/electron/outlook.ps1',import.meta.url),'utf8');
  const index = source.indexOf('$outlook = New-Object');
  assert.ok(index > 0);
  const functions = source.slice(0,index);
  assert.doesNotMatch(functions, /-ComObject|Outlook\.Application/i);
  const stub = readFileSync(new URL('./outlook-fixture.ps1',import.meta.url),'utf8');
  const output = execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',
    functions + "\n$scenario = '" + scenario + "'\n" + stub],
    {encoding:'utf8',windowsHide:true,timeout:process.env.GITHUB_ACTIONS === 'true' ? 45000 : 15000});
  return JSON.parse(output);
}

const windows = {skip:process.platform !== 'win32'};
test('Outlook COM query applies the 31-day filter, handles boundaries, and reads each master once',windows,()=>{
  const result = query('normal');
  assert.equal(result.masterReads,1);
  const entries = result.snapshot.entries;
  assert.deepEqual(entries.map(e=>e.entryId),['first','last','series']);
  assert.equal(entries[0].date,result.snapshot.windowStart);
  assert.equal(entries[2].pattern.type,0);
  assert.equal(entries[2].exceptions[result.snapshot.windowStart].deleted,true);
});

test('Outlook COM distinguishes an empty calendar from a failed restriction',windows,()=>{
  assert.deepEqual(query('empty').snapshot.entries,[]);
  assert.equal(query('failure').error,'Calendar query failed');
});

test('Outlook COM rejects an invalid date filter or a missing recurrence master',windows,()=>{
  assert.equal(query('outside').error,'Invalid date filter');
  assert.equal(query('no-master').error,'Missing recurrence master');
});
