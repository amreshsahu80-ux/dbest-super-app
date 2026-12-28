const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index-26.html', 'utf8');

// Exercise the actual browser functions without starting the application.
function loadFunction(name, context) {
  const start = html.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' is missing');
  const end = html.indexOf('\nfunction ', start + 1);
  assert.ok(end > start, name + ' boundary is missing');
  vm.runInNewContext(html.slice(start, end), context);
  return context[name];
}

test('cab route preserves pickup, ordered stops and destination', () => {
  const context = {rideDraft: {pickup: 'A', stops: ['B', '', 'C'], drop: 'D'}};
  const points = loadFunction('rideRoutePoints', context)();
  assert.equal(JSON.stringify(points), JSON.stringify(['A', 'B', 'C', 'D']));
  context.rideDraft.stops = null;
  assert.equal(JSON.stringify(context.rideRoutePoints()), JSON.stringify(['A', 'D']));
});

test('cab fare respects configured minimum, surge, fee and tax', () => {
  const context = {window: {}, rideConfig: {surge: 2, platformFee: 10, taxPercent: 5}};
  const fare = loadFunction('rideFare', context);
  assert.equal(fare({base: 20, perKm: 10, minFare: 50}, 1), 116);
  assert.equal(fare({base: 20, perKm: 10, minFare: 50}, 5), 158);
  context.window.DBEST_CAB_COMPETITIVE_FARES = {fare: () => 99};
  assert.equal(fare({id: 'sedan'}, 5), 99);
});
