/**
 * Demand forecasting for reorder planning.
 *
 * Approach: bucket stock-out history into weekly totals, then fit a simple
 * ordinary-least-squares regression of quantity-per-week against week index.
 * The fitted line's slope gives the consumption trend (rising/falling/flat)
 * and its projected next-period value gives the forward daily consumption
 * rate used to estimate days of stock remaining and a suggested reorder point.
 *
 * This is intentionally a transparent statistical method (linear regression
 * over real transaction history) rather than a black-box model, so every
 * number it produces can be traced back to the underlying data.
 */

export interface ConsumptionEvent {
  /** How many days before "now" this stock-out happened (0 = today). */
  daysAgo: number;
  quantity: number;
}

export type Trend = 'rising' | 'falling' | 'flat';

export interface ForecastResult {
  /** Projected consumption per day, for the period immediately ahead. */
  dailyRate: number;
  /** Slope of quantity-per-week across the lookback window. */
  weeklyTrendSlope: number;
  trend: Trend;
  /** Whole days of stock left at the projected rate; null if not depleting. */
  daysOfStockLeft: number | null;
  /** Reorder point implied by the projected rate and supply lead time. */
  suggestedReorderPoint: number;
  /** Number of weekly buckets that had any recorded consumption. */
  weeksWithData: number;
}

const WEEK_DAYS = 7;

/** Groups consumption events into weekly buckets, most recent bucket last. */
export function bucketByWeek(events: ConsumptionEvent[], windowDays: number): number[] {
  const weekCount = Math.ceil(windowDays / WEEK_DAYS);
  const buckets = new Array(weekCount).fill(0);
  for (const e of events) {
    if (e.daysAgo < 0 || e.daysAgo >= windowDays) continue;
    // daysAgo=0..6 -> most recent bucket (last index), older weeks toward index 0
    const weekFromNow = Math.floor(e.daysAgo / WEEK_DAYS);
    const idx = weekCount - 1 - weekFromNow;
    if (idx >= 0 && idx < weekCount) buckets[idx] += e.quantity;
  }
  return buckets;
}

/** Ordinary least-squares slope and intercept for y against index 0..n-1. */
export function linearRegression(y: number[]): { slope: number; intercept: number } {
  const n = y.length;
  if (n < 2) return { slope: 0, intercept: n === 1 ? y[0] : 0 };
  const xs = Array.from({ length: n }, (_, i) => i);
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = y.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - meanX) * (y[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }
  const slope = den === 0 ? 0 : num / den;
  const intercept = meanY - slope * meanX;
  return { slope, intercept };
}

const TREND_EPSILON = 0.05; // units/week change treated as "flat"

export function classifyTrend(slope: number): Trend {
  if (slope > TREND_EPSILON) return 'rising';
  if (slope < -TREND_EPSILON) return 'falling';
  return 'flat';
}

/**
 * Forecasts demand for a single item from its recent stock-out history.
 * @param events    stock-out transactions for the item within the lookback window
 * @param windowDays lookback window in days (e.g. 84 = 12 weeks)
 * @param leadTimeDays assumed supplier lead time used to size the reorder point
 */
export function forecastDemand(
  events: ConsumptionEvent[],
  windowDays = 84,
  leadTimeDays = 14,
): ForecastResult {
  const weeks = bucketByWeek(events, windowDays);
  const weeksWithData = weeks.filter((w) => w > 0).length;
  const { slope, intercept } = linearRegression(weeks);

  // Project the *next* week's consumption from the fitted line, floored at 0
  // (a falling trend should not be extrapolated into negative consumption).
  const nextWeekProjection = Math.max(0, intercept + slope * weeks.length);
  const dailyRate = nextWeekProjection / WEEK_DAYS;

  const trend = classifyTrend(slope);
  const suggestedReorderPoint = Math.round(dailyRate * leadTimeDays);

  return {
    dailyRate,
    weeklyTrendSlope: slope,
    trend,
    daysOfStockLeft: null, // filled in by the caller, who knows current_stock
    suggestedReorderPoint,
    weeksWithData,
  };
}

/** Combines a forecast with the item's current stock to get days-of-stock-left. */
export function daysOfStockLeft(dailyRate: number, currentStock: number): number | null {
  if (dailyRate <= 0) return null;
  return Math.floor(currentStock / dailyRate);
}
