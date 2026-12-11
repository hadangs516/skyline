/* Node tests for 하늘선 engine. Run: node tests/engine.test.js */
const assert = require('node:assert');
const E = require('../engine.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('PASS ' + name); }
  catch (e) { console.error('FAIL ' + name + ' — ' + e.message); process.exitCode = 1; }
}

test('grade boundaries follow AirKorea 4-step scale', () => {
  assert.equal(E.gradeOf('pm10', 30), 1);
  assert.equal(E.gradeOf('pm10', 31), 2);
  assert.equal(E.gradeOf('pm10', 80), 2);
  assert.equal(E.gradeOf('pm10', 81), 3);
  assert.equal(E.gradeOf('pm10', 151), 4);
  assert.equal(E.gradeOf('pm25', 15), 1);
  assert.equal(E.gradeOf('pm25', 76), 4);
  assert.equal(E.gradeOf('o3', 0.030), 1);
  assert.equal(E.gradeOf('o3', 0.151), 4);
  assert.equal(E.gradeOf('pm25', -1), null);
  assert.equal(E.gradeOf('pm25', 'nope'), null);
});

test('cleanest air scores 100 and worst air scores 0', () => {
  assert.equal(E.suitability({ pm10: 1, pm25: 1, o3: 1 }, 'outdoor'), 100);
  assert.equal(E.suitability({ pm10: 4, pm25: 4, o3: 4 }, 'outdoor'), 0);
});

test('same air scores lower as activity gets harder', () => {
  const air = { pm10: 3, pm25: 3, o3: 2 };
  const a = E.suitability(air, 'indoor');
  const b = E.suitability(air, 'window');
  const c = E.suitability(air, 'outdoor');
  const d = E.suitability(air, 'hard');
  assert.ok(a > b && b > c && c > d, `monotonic intensity: ${a} ${b} ${c} ${d}`);
});

test('pm2.5 weighs more than pm10', () => {
  const a = E.hourlyExposure({ pm10: 4, pm25: 1, o3: 1 }, 'outdoor');
  const b = E.hourlyExposure({ pm10: 1, pm25: 4, o3: 1 }, 'outdoor');
  assert.ok(b > a, `${b} should exceed ${a}`);
});

test('unknown pollutant/activity is rejected instead of silently scoring', () => {
  assert.throws(() => E.gradeOf('co2', 5));
  assert.throws(() => E.suitability({ pm10: 1, pm25: 1, o3: 1 }, 'flying'));
});

test('bestHourFor stays inside the window and prefers the requested hour on ties', () => {
  const flat = [];
  for (let h = 7; h <= 18; h++) flat.push({ hour: h, pm10: 2, pm25: 2, o3: 2 });
  const tie = E.bestHourFor(flat, 12, 2);
  assert.equal(tie.hour, 12, 'tie should keep the requested hour');

  const cleanAt11 = flat.map(h => h.hour === 11 ? { hour: 11, pm10: 1, pm25: 1, o3: 1 } : h);
  assert.equal(E.bestHourFor(cleanAt11, 12, 2).hour, 11, 'moves one hour to the cleaner hour');
  const cleanAt15 = flat.map(h => h.hour === 15 ? { hour: 15, pm10: 1, pm25: 1, o3: 1 } : h);
  assert.equal(E.bestHourFor(cleanAt15, 12, 2).hour, 12, '15 is outside ±2 of 12, so it stays');
});

test('plan moves outdoor slots, keeps indoor slots, and recommends ventilation', () => {
  const hours = E.parseCsv(E.SAMPLE.hours.map(h => [h.hour, h.pm10v, h.pm25v, h.o3v].join(',')).join('\n'));
  const plan = E.buildPlan(hours, E.DEFAULT_TIMETABLE, { window: 2 });
  const indoor = plan.slots.filter(s => s.slot.activity === 'indoor');
  assert.ok(indoor.every(s => s.action === 'keep'), 'indoor slots never move');
  assert.equal(plan.ventilation.length, 2);
  assert.ok(plan.ventilation[0].hour < plan.ventilation[1].hour, 'ventilation hours sorted');
  assert.ok(plan.averageScore > 0 && plan.averageScore <= 100);
});

test('very bad air cancels outdoor activity and says so', () => {
  const hours = [];
  for (let h = 7; h <= 18; h++) hours.push({ hour: h, pm10: 4, pm25: 4, o3: 4 });
  const plan = E.buildPlan(hours, [{ id: 'p', label: '체육', hour: 10, activity: 'hard' }], {});
  assert.equal(plan.slots[0].action, 'indoor');
  assert.match(plan.headline, /야외 활동을 하지 말고/);
});

test('parseCsv skips headers, blank lines and bad rows', () => {
  const rows = E.parseCsv('시각,PM10,PM25,O3\n\n9,44,22,0.019\nbad,line\n10, 38 , 18 , 0.029 \n');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].hour, 9);
  assert.equal(rows[1].pm25, 2);
  assert.equal(rows[1].pm10, 2);
});

test('notification text lists the moves and the ventilation hours', () => {
  const hours = E.parseCsv(E.SAMPLE.hours.map(h => [h.hour, h.pm10v, h.pm25v, h.o3v].join(',')).join('\n'));
  const plan = E.buildPlan(hours, [{ id: 'p', label: '점심·야외', hour: 14, activity: 'outdoor' }], {});
  const txt = E.notificationText(plan, '12월 12일');
  assert.match(txt, /^\[12월 12일 야외활동 안내\]/);
  assert.match(txt, /환기/);
});

console.log('\n' + passed + ' tests passed');
