import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { forecastDemand, daysOfStockLeft, type ConsumptionEvent } from '@/lib/forecast';

export const dynamic = 'force-dynamic';

const WINDOW_DAYS = 84; // 12 weeks of history
const LEAD_TIME_DAYS = 14; // assumed supplier lead time for reorder sizing

export async function GET(req: Request) {
  const auth = requireRole(req, ['admin', 'manager', 'procurement']);
  if (auth.error) return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  try {
    const items = await sql`
      SELECT id, code, name, unit, current_stock, reorder_point
      FROM items
      ORDER BY code
    `;

    const events = await sql`
      SELECT item_id, quantity, EXTRACT(DAY FROM (CURRENT_DATE - created_at))::int AS days_ago
      FROM transactions
      WHERE type = 'stock_out' AND created_at >= CURRENT_DATE - ${WINDOW_DAYS} * INTERVAL '1 day'
    `;

    const eventsByItem = new Map<number, ConsumptionEvent[]>();
    for (const e of events) {
      const list = eventsByItem.get(e.item_id) ?? [];
      list.push({ daysAgo: Number(e.days_ago), quantity: Number(e.quantity) });
      eventsByItem.set(e.item_id, list);
    }

    const forecasts = items
      .map((item) => {
        const itemEvents = eventsByItem.get(item.id) ?? [];
        const result = forecastDemand(itemEvents, WINDOW_DAYS, LEAD_TIME_DAYS);
        if (result.weeksWithData === 0) return null; // no recent consumption history to forecast from
        const currentStock = Number(item.current_stock);
        return {
          itemId: item.id,
          code: item.code,
          name: item.name,
          unit: item.unit,
          currentStock,
          reorderPoint: Number(item.reorder_point),
          dailyRate: result.dailyRate,
          trend: result.trend,
          daysOfStockLeft: daysOfStockLeft(result.dailyRate, currentStock),
          suggestedReorderPoint: result.suggestedReorderPoint,
          reorderPointLooksLow: result.suggestedReorderPoint > Number(item.reorder_point),
        };
      })
      .filter((f): f is NonNullable<typeof f> => f !== null)
      .sort((a, b) => {
        const aDays = a.daysOfStockLeft ?? Infinity;
        const bDays = b.daysOfStockLeft ?? Infinity;
        return aDays - bDays;
      });

    return NextResponse.json({
      forecasts,
      methodology: {
        windowDays: WINDOW_DAYS,
        leadTimeDays: LEAD_TIME_DAYS,
      },
    });
  } catch (err) {
    console.error('Forecast error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
