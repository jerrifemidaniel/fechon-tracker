import test from 'node:test';
import assert from 'node:assert/strict';

import {
  bucketByWeek,
  linearRegression,
  classifyTrend,
  forecastDemand,
  daysOfStockLeft,
  type ConsumptionEvent,
} from '../lib/forecast.ts';

test('bucketByWeek groups events into the correct weekly buckets, most recent last', () => {
  // 4-week window: index 3 = days 0-6 ago, index 2 = days 7-13 ago,
  // index 1 = days 14-20 ago, index 0 = days 21-27 ago.
  const events: ConsumptionEvent[] = [
    { daysAgo: 0, quantity: 10 },  // this week (index 3)
    { daysAgo: 3, quantity: 5 },   // this week (index 3)
    { daysAgo: 8, quantity: 20 },  // 1 week ago (index 2)
    { daysAgo: 20, quantity: 7 },  // 2 weeks ago (index 1)
  ];
  const buckets = bucketByWeek(events, 28); // 4 weekly buckets
  assert.equal(buckets.length, 4);
  assert.equal(buckets[3], 15); // most recent week: 10 + 5
  assert.equal(buckets[2], 20); // 1 week ago
  assert.equal(buckets[1], 7);  // 2 weeks ago
  assert.equal(buckets[0], 0);  // 3 weeks ago: no events
});

test('bucketByWeek ignores events outside the window', () => {
  const events: ConsumptionEvent[] = [{ daysAgo: 100, quantity: 999 }];
  const buckets = bucketByWeek(events, 28);
  assert.equal(buckets.reduce((a, b) => a + b, 0), 0);
});

test('linearRegression recovers a known slope and intercept exactly', () => {
  // y = 2x + 3
  const y = [3, 5, 7, 9, 11];
  const { slope, intercept } = linearRegression(y);
  assert.ok(Math.abs(slope - 2) < 1e-9);
  assert.ok(Math.abs(intercept - 3) < 1e-9);
});

test('linearRegression on flat data gives ~zero slope', () => {
  const { slope } = linearRegression([10, 10, 10, 10, 10]);
  assert.ok(Math.abs(slope) < 1e-9);
});

test('linearRegression handles fewer than 2 points without throwing', () => {
  assert.deepEqual(linearRegression([]), { slope: 0, intercept: 0 });
  assert.deepEqual(linearRegression([42]), { slope: 0, intercept: 42 });
});

test('classifyTrend labels rising, falling and flat correctly', () => {
  assert.equal(classifyTrend(1), 'rising');
  assert.equal(classifyTrend(-1), 'falling');
  assert.equal(classifyTrend(0), 'flat');
  assert.equal(classifyTrend(0.01), 'flat'); // within epsilon
});

test('forecastDemand projects a rising trend forward, not just the average', () => {
  // Consumption clearly increasing week over week: 5, 10, 15, 20
  const events: ConsumptionEvent[] = [
    { daysAgo: 25, quantity: 5 },
    { daysAgo: 18, quantity: 10 },
    { daysAgo: 11, quantity: 15 },
    { daysAgo: 4, quantity: 20 },
  ];
  const result = forecastDemand(events, 28, 14);
  assert.equal(result.trend, 'rising');
  // Next week projected at 25 (continuing the +5/week trend), i.e. ~3.57/day
  assert.ok(result.dailyRate > 20 / 7, 'projected rate should exceed the most recent week\'s average, given a rising trend');
  assert.equal(result.suggestedReorderPoint, Math.round(result.dailyRate * 14));
});

test('forecastDemand never projects a negative rate on a sharply falling trend', () => {
  const events: ConsumptionEvent[] = [
    { daysAgo: 25, quantity: 100 },
    { daysAgo: 18, quantity: 60 },
    { daysAgo: 11, quantity: 20 },
    { daysAgo: 4, quantity: 0 },
  ];
  const result = forecastDemand(events, 28, 14);
  assert.equal(result.trend, 'falling');
  assert.ok(result.dailyRate >= 0);
});

test('forecastDemand on an item with zero consumption yields zero rate', () => {
  const result = forecastDemand([], 84, 14);
  assert.equal(result.dailyRate, 0);
  assert.equal(result.trend, 'flat');
  assert.equal(result.weeksWithData, 0);
});

test('daysOfStockLeft divides stock by rate and floors it', () => {
  assert.equal(daysOfStockLeft(2, 10), 5);
  assert.equal(daysOfStockLeft(3, 10), 3);
});

test('daysOfStockLeft is null when the rate is zero or negative (nothing being consumed)', () => {
  assert.equal(daysOfStockLeft(0, 10), null);
  assert.equal(daysOfStockLeft(-1, 10), null);
});
