import { db } from '../db';
import { holding, valueHistory, lot } from '../db/schema';
import { eq, desc } from 'drizzle-orm';
import { fetchPrice, toQuoteSymbol } from '../pricing';
import { truncToCents } from '$lib/money';

export async function listHoldings() { return db.select().from(holding).all(); }
export async function getHolding(id: number) { return db.select().from(holding).where(eq(holding.id, id)).get(); }
export async function createHolding(input: { symbol: string; name: string; kind?: string; categoryId: number | null; accountId?: number | null; currentValue: number }) {
  return db.insert(holding).values(input).returning().get();
}
export async function updateHolding(id: number, input: { symbol: string; name: string; kind?: string; categoryId: number | null; accountId?: number | null }) {
  return db.update(holding).set({ ...input, updatedAt: new Date() }).where(eq(holding.id, id)).returning().get();
}
// Write a holding's value from a known per-share price: value = shares x price.
// Also caches the price on the holding so a later offline buy/sell can reuse it.
export function applyHoldingPrice(id: number, price: number) {
  const h = db.select().from(holding).where(eq(holding.id, id)).get();
  if (!h) throw new Error('holding not found');
  const lots = db.select().from(lot).where(eq(lot.holdingId, id)).all();
  const shares = lots.reduce((s, l) => s + l.shares, 0);
  const value = truncToCents(shares * price);
  // Overwrite the most-recent snapshot rather than appending, so backfilled history is preserved.
  const latest = db
    .select()
    .from(valueHistory)
    .where(eq(valueHistory.holdingId, id))
    .orderBy(desc(valueHistory.recordedAt))
    .limit(1)
    .get();
  if (latest) {
    db.update(valueHistory).set({ value }).where(eq(valueHistory.id, latest.id)).run();
  } else {
    db.insert(valueHistory).values({ holdingId: id, value }).run();
  }
  db.update(holding).set({ currentValue: value, lastPrice: price, updatedAt: new Date() }).where(eq(holding.id, id)).run();
  return { symbol: h.symbol, shares, price, value };
}

// Refresh every holding with one price lookup per instrument. The same fund is often
// held in several accounts; looking each one up separately burns the API's per-minute
// quota (8 on Twelve Data's free tier). If the quota is exhausted anyway (e.g. repeat
// clicks), wait for the next minute and retry rather than fail. A lookup that still
// fails leaves those holdings unchanged.
const RATE_LIMIT_WAIT_MS = 61_000;
const RATE_LIMIT_RETRIES = 3;
const isRateLimited = (e: unknown) => e instanceof Error && /API credits/i.test(e.message);

export async function refreshAllHoldings(opts?: {
  apiKey?: string;
  fetchFn?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}) {
  const sleep = opts?.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const priceWithRetry = async (quote: string) => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await fetchPrice(quote, opts);
      } catch (e) {
        if (!isRateLimited(e) || attempt >= RATE_LIMIT_RETRIES) throw e;
        await sleep(RATE_LIMIT_WAIT_MS);
      }
    }
  };
  const groups = new Map<string, { symbol: string; ids: number[] }>();
  for (const h of await listHoldings()) {
    const quote = toQuoteSymbol(h.symbol, h.kind);
    const g = groups.get(quote) ?? { symbol: h.symbol, ids: [] };
    g.ids.push(h.id);
    groups.set(quote, g);
  }
  const refreshed: { symbol: string; price: number; value: number; holdings: number }[] = [];
  const errors: { symbol: string; message: string }[] = [];
  for (const [quote, g] of groups) {
    try {
      const price = await priceWithRetry(quote);
      const value = g.ids.reduce((s, id) => s + applyHoldingPrice(id, price).value, 0);
      refreshed.push({ symbol: g.symbol, price, value: truncToCents(value), holdings: g.ids.length });
    } catch (e) {
      errors.push({ symbol: g.symbol, message: e instanceof Error ? e.message : String(e) });
    }
  }
  return { refreshed, errors };
}

export async function refreshHoldingValue(
  id: number,
  opts?: { apiKey?: string; fetchFn?: typeof fetch }
) {
  const h = await getHolding(id);
  if (!h) throw new Error('holding not found');
  const price = await fetchPrice(toQuoteSymbol(h.symbol, h.kind), opts);
  return applyHoldingPrice(id, price);
}
