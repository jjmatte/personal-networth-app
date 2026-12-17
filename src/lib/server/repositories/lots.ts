import { db } from '../db';
import { lot, holding } from '../db/schema';
import { eq } from 'drizzle-orm';
import { refreshHoldingValue, getHolding, applyHoldingPrice } from './holdings';
import { fetchPrice, toQuoteSymbol } from '../pricing';

type PriceOpts = { apiKey?: string; fetchFn?: typeof fetch };

export async function listLots(holdingId: number) {
  return db.select().from(lot).where(eq(lot.holdingId, holdingId)).all();
}
export async function listPurchases() {
  return db
    .select({
      id: lot.id,
      holdingId: lot.holdingId,
      symbol: holding.symbol,
      name: holding.name,
      tradeDate: lot.tradeDate,
      shares: lot.shares,
      pricePerShare: lot.pricePerShare,
      fee: lot.fee
    })
    .from(lot)
    .innerJoin(holding, eq(lot.holdingId, holding.id))
    .all();
}
export async function createLot(input: { holdingId: number; tradeDate: Date; shares: number; pricePerShare: number; fee?: number; note?: string }) {
  return db.insert(lot).values(input).returning().get();
}
export async function deleteLot(id: number) { db.delete(lot).where(eq(lot.id, id)).run(); }

// A purchase or sale changes the share count, so re-derive the holding's value.
// Try a fresh live price; if that fails, fall back to the cached last price so an
// offline buy/sell still reflects the new share count. A holding that has never
// been priced stays at $0 until its first refresh. Returns priced=false on either
// fallback so the UI can warn the value may be stale.
async function repriceAfterLotChange(holdingId: number, opts?: PriceOpts) {
  try {
    await refreshHoldingValue(holdingId, opts);
    return true;
  } catch {
    const h = await getHolding(holdingId);
    if (h && h.lastPrice != null) applyHoldingPrice(holdingId, h.lastPrice);
    return false;
  }
}

export async function addLotAndRefresh(
  input: { holdingId: number; tradeDate: Date; shares: number; pricePerShare: number; fee?: number; note?: string },
  opts?: PriceOpts
) {
  const created = await createLot(input);
  const priced = await repriceAfterLotChange(input.holdingId, opts);
  return { lot: created, priced };
}

export async function removeLotAndRefresh(id: number, opts?: PriceOpts) {
  const existing = db.select().from(lot).where(eq(lot.id, id)).get();
  await deleteLot(id);
  const priced = existing ? await repriceAfterLotChange(existing.holdingId, opts) : false;
  return { priced };
}

// Correct a holding's share count to an exact figure. Shares are derived from lots, so
// this records one adjustment lot for the difference rather than rewriting history.
// The adjustment is booked at the current price so the correction itself doesn't show
// up as a gain or loss: live price if available, else the cached last price, else the
// price implied by the current value. Returns adjusted=false when nothing changed.
const SHARE_EPSILON = 1e-9;

export async function setHoldingShares(holdingId: number, targetShares: number, opts?: PriceOpts) {
  const h = await getHolding(holdingId);
  if (!h) throw new Error('holding not found');
  const current = (await listLots(holdingId)).reduce((s, l) => s + l.shares, 0);
  const delta = targetShares - current;
  if (Math.abs(delta) < SHARE_EPSILON) return { adjusted: false, priced: true };

  let price: number | null = null;
  let priced = true;
  try {
    price = await fetchPrice(toQuoteSymbol(h.symbol, h.kind), opts);
  } catch {
    priced = false;
    price = h.lastPrice ?? (current > 0 && h.currentValue > 0 ? h.currentValue / current : null);
  }

  await createLot({
    holdingId,
    tradeDate: new Date(),
    shares: delta,
    pricePerShare: price ?? 0,
    note: 'Share adjustment'
  });
  if (price != null) applyHoldingPrice(holdingId, price);
  return { adjusted: true, priced };
}
