import assert from 'node:assert/strict';
import test from 'node:test';
import { compass, emptyTrip, formatDistance, metresBetween, navigate, speedValue, updateTrip, type Fix, type Route } from '../src/domain.ts';

const origin = { longitude: 0, latitude: 0 };
const end = { longitude: 0.005, latitude: 0 };
const middle = { longitude: 0.002, latitude: 0 };
function fix(longitude: number, latitude = 0, timestamp = 10000, accuracy = 5): Fix {
  return { longitude, latitude, timestamp, accuracy, speed: 12, altitude: 0, heading: 90 };
}
const route: Route = {
  line: [origin, middle, end],
  distance: metresBetween(origin, end), duration: 90,
  steps: [
    { point: origin, instruction: 'Depart', type: 'depart', distance: 220, duration: 35 },
    { point: middle, instruction: 'Turn right', type: 'turn', distance: 330, duration: 55 },
    { point: end, instruction: 'Arrive', type: 'arrive', distance: 0, duration: 0 },
  ],
};

test('trip accrues credible movement and discards stale or inaccurate fixes', () => {
  const first = fix(0);
  const next = fix(0.001, 0, 20000);
  const trip = updateTrip(updateTrip(emptyTrip, null, first), first, next);
  assert.ok(trip.distance > 110 && trip.distance < 112);
  assert.equal(trip.elapsed, 10);
  assert.equal(trip.maxSpeed, 12);
  assert.deepEqual(updateTrip(trip, next, fix(0.002, 0, 21000, 90)), trip);
  assert.deepEqual(updateTrip(trip, next, fix(0, 0, 19500)), trip);
  assert.equal(updateTrip(trip, next, fix(0.03, 0, 60000)).distance, trip.distance);
});

test('trip ignores stationary drift and implausible jumps', () => {
  const first = fix(0);
  const trip = updateTrip(emptyTrip, null, first);
  assert.equal(updateTrip(trip, first, fix(0.000015, 0, 11000)).distance, 0);
  assert.equal(updateTrip(trip, first, fix(0.002, 0, 11000)).distance, 0);
});

test('navigation tracks maneuvers, reroute threshold and arrival', () => {
  const approaching = navigate(route, fix(0.001), 0);
  assert.equal(approaching.index, 1);
  assert.ok(approaching.toStep > 100);
  assert.ok(approaching.distance < route.distance);
  assert.equal(approaching.offRoute, false);
  assert.equal(navigate(route, fix(0.003, 0.002), 1).offRoute, true);
  assert.equal(navigate(route, fix(0.003), 1).index, 2);
  assert.equal(navigate(route, fix(0.0049), 2).arrived, true);
  assert.equal(navigate(route, fix(0.0049, 0.001), 2).arrived, false);
});

test('labels handle units, heading wraparound and unavailable speed', () => {
  assert.equal(formatDistance(1609.344, 'imperial'), '1.0 mi');
  assert.equal(formatDistance(321.8, 'metric', true), '320 m');
  assert.equal(speedValue(21.46, 'imperial'), '48');
  assert.equal(speedValue(21.46, 'metric'), '77');
  assert.equal(speedValue(-1, 'metric'), '–');
  assert.equal(compass(359), 'N');
  assert.equal(compass(45), 'NE');
});
