import { describe, it, expect } from 'vitest';
import { summarizeHoldings } from './holding-summary';

describe('summarizeHoldings', () => {
	it('sums shares and value for the same symbol across accounts', () => {
		const rows = summarizeHoldings([
			{ id: 1, symbol: 'VOO', name: 'S&P 500', kind: 'equity', accountId: 1, shares: 30, currentValue: 3000 },
			{ id: 2, symbol: 'voo', name: 'S&P 500', kind: 'equity', accountId: 2, shares: 20, currentValue: 2000 },
			{ id: 3, symbol: 'BND', name: 'Bonds', kind: 'equity', accountId: 1, shares: 10, currentValue: 700 }
		]);
		expect(rows).toEqual([
			{ symbol: 'VOO', name: 'S&P 500', kind: 'equity', shares: 50, value: 5000, accounts: 2, pricePerShare: 100, holdingIds: [1, 2] },
			{ symbol: 'BND', name: 'Bonds', kind: 'equity', shares: 10, value: 700, accounts: 1, pricePerShare: 70, holdingIds: [3] }
		]);
	});

	it('keeps an equity and a crypto with the same ticker apart', () => {
		const rows = summarizeHoldings([
			{ id: 1, symbol: 'BTC', name: 'Bitcoin', kind: 'crypto', accountId: null, shares: 1, currentValue: 10 },
			{ id: 2, symbol: 'BTC', name: 'Some ETF', kind: 'equity', accountId: null, shares: 1, currentValue: 5 }
		]);
		expect(rows).toHaveLength(2);
	});

	it('leaves price empty for an unpriced or empty holding', () => {
		const [row] = summarizeHoldings([
			{ id: 1, symbol: 'NEW', name: 'New', kind: 'equity', accountId: null, shares: 0, currentValue: 0 }
		]);
		expect(row.pricePerShare).toBeNull();
		expect(row.accounts).toBe(1);
	});
});
