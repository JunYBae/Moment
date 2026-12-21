const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { snoozePlan } = require('../../src/electron/reminder-timing.js');

test('remaining minutes update as time passes and show when the event starts', () => {
  const container = { replaceChildren() {}, querySelectorAll: () => [] };
  const context = {
    document: { getElementById: () => container },
    window: { reminderOverlay: { onUpdate: () => {}, onTheme: () => {} } },
    setInterval: () => 1,
    Date,
  };
  context.MomentLanguage = require("../../src/electron/language.js");
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../src/electron/reminder.js'), 'utf8'), context);
  const start = 600000;
  assert.equal(context.formatRemaining(start, 0), '시작까지 10분 남음');
  assert.equal(context.formatRemaining(start, 60000), '시작까지 9분 남음');
  assert.equal(context.formatRemaining(start, start), '일정이 시작됐어요');
  assert.equal(context.formatRemaining(start, start + 60000), '일정이 시작됐어요');
  assert.equal(context.formatRemaining(start, start + 60000, start + 60000), '일정이 종료됐어요');
  assert.equal(context.formatRange('09:00', '13:30'), '오전 9:00 ~ 오후 1:30');
  assert.equal(context.formatTime(new Date(2026, 11, 10, 0, 15).getTime()), '오전 12:15');
  assert.equal(context.formatTime(new Date(2026, 11, 10, 11, 15).getTime()), '오전 11:15');
  assert.equal(context.formatTime(new Date(2026, 11, 10, 12, 15).getTime()), '오후 12:15');
  assert.equal(context.formatTime(new Date(2026, 11, 10, 23, 15).getTime()), '오후 11:15');
});

test('snooze delay adapts to the remaining time and does not exceed the boundary', () => {
  const minute = 60000;
  const start = 10 * minute;
  const end = 20 * minute;
  assert.deepEqual(snoozePlan(start, end, 0), { delay: 5 * minute, label: '5분 후 다시 알림' });
  assert.deepEqual(snoozePlan(start, end, 6.5 * minute), { delay: 3 * minute, label: '3분 후 다시 알림' });
  assert.deepEqual(snoozePlan(start, end, 9.5 * minute), { delay: .5 * minute, label: '시작 시 다시 알림' });
  assert.deepEqual(snoozePlan(start, end, 17.5 * minute), { delay: 2 * minute, label: '2분 후 다시 알림' });
  assert.deepEqual(snoozePlan(start, end, 19.5 * minute), { delay: .5 * minute, label: '종료 시 다시 알림' });
  assert.equal(snoozePlan(start, end, end), null);
  assert.equal(snoozePlan(start, null, start), null);
  assert.deepEqual(snoozePlan(start, end, 0, 2), { delay: 2 * minute, label: '2분 후 다시 알림' });
  assert.deepEqual(snoozePlan(start, end, 6.5 * minute, 10), { delay: 3 * minute, label: '3분 후 다시 알림' });
  assert.deepEqual(snoozePlan(start, end, 0, 0), { delay: 5 * minute, label: '5분 후 다시 알림' });
});

test('alarm gain scales with the slider and stays silent at zero', async () => {
  const peaks=[];
  class AudioContext {
    currentTime=0;
    async resume() {}
    createOscillator() {return {frequency:{},connect:g=>g,start(){},stop(){}};}
    createGain() {
      return {connect(){},gain:{
        setValueAtTime(){}, linearRampToValueAtTime(value){peaks.push(value);},
        exponentialRampToValueAtTime(){},
      }};
    }
  }
  const context={
    document:{getElementById:()=>({})},window:{reminderOverlay:{onUpdate(){},onTheme(){}}},
    setInterval(){},AudioContext,
  };
  context.MomentLanguage = require("../../src/electron/language.js");
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../src/electron/reminder.js'),'utf8'),context);
  await context.playChime(0);
  assert.deepEqual(peaks,[]);
  await context.playChime(50);
  await context.playChime(100);
  assert.equal(peaks.length,4);
  assert.equal(peaks[0]*2,peaks[2]);
  await context.playChime();
  assert.equal(peaks[4],0.19);
});
