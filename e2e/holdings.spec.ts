import { test, expect } from '@playwright/test';
import { addHolding } from './helpers';

test('add a holding; value is derived, never typed', async ({ page }) => {
	await page.goto('/investments');
	await page.getByRole('button', { name: 'Manage holdings' }).click();
	const dialog = page.getByRole('dialog');

	await dialog.getByLabel('Symbol').fill('RFSH');
	await dialog.getByLabel('Name').fill('Refresh Test ETF');
	await dialog.getByRole('button', { name: 'Add holding' }).click();
	await expect(dialog.getByRole('link', { name: 'RFSH', exact: true })).toBeVisible();

	// No manual dollar entry exists anymore — value only comes from a price refresh.
	await expect(dialog.getByLabel('New value for RFSH')).toHaveCount(0);

	// Refresh works (priced against the local stub); with no shares yet it stays $0.
	await dialog.getByRole('button', { name: 'Refresh RFSH price' }).click();
	await expect(page.getByText(/couldn't refresh/i)).toHaveCount(0);
});

test('set a holding to an exact share count, up or down', async ({ page }) => {
	await addHolding(page, 'SHR1', 'Share Edit Fund');
	await page.getByRole('button', { name: 'Manage holdings' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.locator('summary', { hasText: 'No account' }).click();

	const shares = dialog.getByLabel('Shares of SHR1');
	const save = dialog.getByRole('button', { name: 'Save SHR1 shares' });
	await expect(save).toBeDisabled();

	// Priced against the local stub ($100/share).
	await shares.fill('7');
	await save.click();
	await expect(shares).toHaveValue('7');
	await expect(dialog.locator('details', { hasText: 'No account' })).toContainText('$700');

	await shares.fill('4.5');
	await save.click();
	await expect(shares).toHaveValue('4.5');
	await expect(dialog.locator('details', { hasText: 'No account' })).toContainText('$450');
	await expect(save).toBeDisabled();
});

test('the holding summary totals the same fund across holdings', async ({ page }) => {
	await page.goto('/investments');
	await page.getByRole('button', { name: 'Manage holdings' }).click();
	const dialog = page.getByRole('dialog');
	for (let i = 0; i < 2; i++) {
		await dialog.getByLabel('Symbol').fill('SUM1');
		await dialog.getByLabel('Name').fill('Summary Fund');
		await dialog.getByRole('button', { name: 'Add holding' }).click();
		await expect(dialog.getByLabel('Shares of SUM1')).toHaveCount(i + 1);
	}
	const inputs = dialog.getByLabel('Shares of SUM1');
	const saves = dialog.getByRole('button', { name: 'Save SUM1 shares' });
	await inputs.nth(0).fill('3');
	await saves.nth(0).click();
	await expect(inputs.nth(0)).toHaveValue('3');
	await inputs.nth(1).fill('5');
	await saves.nth(1).click();
	await expect(inputs.nth(1)).toHaveValue('5');
	await dialog.getByRole('button', { name: 'Close' }).click();

	const row = page.locator('tr', { hasText: 'SUM1' });
	await expect(row.getByRole('cell', { name: '8', exact: true })).toBeVisible();
	await expect(row).toContainText('$800');
	// Spread over two holdings, so there's no single detail page to link to.
	await expect(row.getByRole('link')).toHaveCount(0);
});
