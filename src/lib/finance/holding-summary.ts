// Roll the same instrument held in several accounts up into one line:
// e.g. VOO in a Roth and a taxable account -> one VOO row with summed shares and value.
export interface SummaryInput {
	id: number;
	symbol: string;
	name: string;
	kind: string;
	accountId: number | null;
	shares: number;
	currentValue: number;
}

export interface SummaryRow {
	symbol: string;
	name: string;
	kind: string;
	shares: number;
	value: number;
	accounts: number;
	pricePerShare: number | null;
	/** The per-account holdings rolled into this row. */
	holdingIds: number[];
}

export function summarizeHoldings(holdings: SummaryInput[]): SummaryRow[] {
	const groups = new Map<string, SummaryRow & { accountIds: Set<number | null> }>();
	for (const h of holdings) {
		const key = `${h.kind}:${h.symbol.trim().toUpperCase()}`;
		const g = groups.get(key) ?? {
			symbol: h.symbol.trim().toUpperCase(),
			name: h.name,
			kind: h.kind,
			shares: 0,
			value: 0,
			accounts: 0,
			pricePerShare: null,
			holdingIds: [],
			accountIds: new Set<number | null>()
		};
		g.shares += h.shares;
		g.value += h.currentValue;
		g.accountIds.add(h.accountId);
		g.holdingIds.push(h.id);
		groups.set(key, g);
	}
	return [...groups.values()]
		.map(({ accountIds, ...row }) => ({
			...row,
			accounts: accountIds.size,
			pricePerShare: row.shares > 0 && row.value > 0 ? row.value / row.shares : null
		}))
		.sort((a, b) => b.value - a.value || a.symbol.localeCompare(b.symbol));
}
