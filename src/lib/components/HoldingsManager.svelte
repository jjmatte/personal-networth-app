<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatUsd } from '$lib/money';

	type Holding = {
		id: number;
		symbol: string;
		name: string;
		kind: string;
		categoryId: number | null;
		accountId: number | null;
		currentValue: number;
		shares: number;
	};

	let {
		holdings,
		categories,
		accounts,
		form
	}: {
		holdings: Holding[];
		categories: { id: number; name: string }[];
		accounts: { id: number; name: string }[];
		form: { holdingError?: string; priceWarning?: boolean } | null;
	} = $props();

	let editingId = $state<number | null>(null);
	// Which account groups are expanded, keyed by account id ('none' = no account).
	let open = $state<Record<string, boolean>>({});
	// Share figures being typed, keyed by holding id; absent = untouched.
	let drafts = $state<Record<number, string>>({});

	const groupKey = (accountId: number | null) => (accountId === null ? 'none' : String(accountId));

	// One group per account, in account order; holdings with no (or a deleted) account go last.
	let groups = $derived.by(() => {
		const list: { key: string; name: string; holdings: Holding[] }[] = accounts.map((a) => ({
			key: groupKey(a.id),
			name: a.name,
			holdings: holdings.filter((h) => h.accountId === a.id)
		}));
		const known = new Set(accounts.map((a) => a.id));
		const orphans = holdings.filter((h) => h.accountId === null || !known.has(h.accountId));
		if (orphans.length > 0) list.push({ key: 'none', name: 'No account', holdings: orphans });
		return list;
	});

	// Shown in the shares box; rounded so float noise from adjustments doesn't leak in.
	const shareText = (shares: number) => String(Number(shares.toFixed(8)));
	const groupValue = (hs: Holding[]) => hs.reduce((s, h) => s + h.currentValue, 0);
	const isDirty = (h: Holding) => drafts[h.id] !== undefined && drafts[h.id] !== shareText(h.shares);

	function categoryName(categoryId: number | null) {
		if (categoryId === null) return 'Uncategorized';
		return categories.find((c) => c.id === categoryId)?.name ?? 'Uncategorized';
	}
</script>

{#if form?.holdingError}
	<p class="mb-4 rounded bg-red-100 p-3 text-red-900">{form.holdingError}</p>
{/if}

{#if form?.priceWarning}
	<p class="mb-4 rounded bg-amber-100 p-3 text-amber-900">
		Couldn't refresh the live price — value may be stale.
	</p>
{/if}

{#if groups.length === 0}
	<p class="mb-6 text-sm text-gray-500">No accounts or holdings yet.</p>
{:else}
	<div class="mb-6 divide-y rounded border">
		{#each groups as group (group.key)}
			<details bind:open={open[group.key]}>
				<summary class="flex cursor-pointer items-center gap-2 p-3 hover:bg-gray-50">
					<span class="flex-1 font-medium">{group.name}</span>
					<span class="text-sm text-gray-500">
						{group.holdings.length}
						{group.holdings.length === 1 ? 'holding' : 'holdings'}
					</span>
					<span class="w-28 text-right">{formatUsd(groupValue(group.holdings))}</span>
				</summary>
				<div class="divide-y border-t">
					{#if group.holdings.length === 0}
						<p class="p-3 pl-6 text-sm text-gray-500">
							No holdings in this account yet — add one below and pick this account.
						</p>
					{/if}
					{#each group.holdings as holding (holding.id)}
						<div class="flex items-center gap-2 p-2 pl-6">
							{#if editingId === holding.id}
								<form
									method="POST"
									action="?/updateHolding"
									use:enhance={() => {
										return async ({ update }) => {
											editingId = null;
											await update();
										};
									}}
									class="flex flex-1 flex-wrap items-center gap-2"
								>
									<input type="hidden" name="id" value={holding.id} />
									<input name="symbol" value={holding.symbol} class="w-20 rounded border px-2 py-1" />
									<input name="name" value={holding.name} class="flex-1 rounded border px-2 py-1" />
									<select name="kind" class="rounded border px-2 py-1">
										<option value="equity" selected={holding.kind === 'equity'}>Equity</option>
										<option value="crypto" selected={holding.kind === 'crypto'}>Crypto</option>
									</select>
									<select name="categoryId" class="rounded border px-2 py-1">
										<option value="">Uncategorized</option>
										{#each categories as category (category.id)}
											<option value={category.id} selected={category.id === holding.categoryId}>
												{category.name}
											</option>
										{/each}
									</select>
									<select name="accountId" aria-label="Account" class="rounded border px-2 py-1">
										<option value="">No account</option>
										{#each accounts as account (account.id)}
											<option value={account.id} selected={account.id === holding.accountId}>
												{account.name}
											</option>
										{/each}
									</select>
									<button type="submit">Save</button>
									<button type="button" onclick={() => (editingId = null)}>Cancel</button>
								</form>
							{:else}
								<a class="w-20 text-blue-700 underline" href={`/holdings/${holding.id}`}>
									{holding.symbol}
								</a>
								<span class="flex-1">{holding.name}</span>
								<span class="w-32 text-sm text-gray-600">{categoryName(holding.categoryId)}</span>
								<form
									method="POST"
									action="?/setShares"
									use:enhance={() => {
										return async ({ update, result }) => {
											await update({ reset: false });
											if (result.type === 'success') delete drafts[holding.id];
										};
									}}
									class="flex items-center gap-1"
								>
									<input type="hidden" name="id" value={holding.id} />
									<input
										name="shares"
										type="number"
										step="any"
										min="0"
										required
										aria-label={`Shares of ${holding.symbol}`}
										value={drafts[holding.id] ?? shareText(holding.shares)}
										oninput={(e) => (drafts[holding.id] = e.currentTarget.value)}
										class="w-28 rounded border px-2 py-1 text-right"
									/>
									<span class="text-sm text-gray-500">sh</span>
									<button
										type="submit"
										aria-label={`Save ${holding.symbol} shares`}
										disabled={!isDirty(holding)}
										class="rounded border px-2 py-1 text-sm hover:bg-gray-50 disabled:opacity-40"
									>
										Set
									</button>
								</form>
								<span class="w-24 text-right">{formatUsd(holding.currentValue)}</span>
								<button type="button" onclick={() => (editingId = holding.id)}>Edit</button>
							{/if}
							<form method="POST" action="?/refreshHolding" use:enhance class="flex items-center gap-2">
								<input type="hidden" name="id" value={holding.id} />
								<button type="submit" aria-label={`Refresh ${holding.symbol} price`}>Refresh</button>
							</form>
						</div>
					{/each}
				</div>
			</details>
		{/each}
	</div>
{/if}

<form
	method="POST"
	action="?/createHolding"
	use:enhance={({ formData }) => {
		const account = formData.get('accountId');
		const key = groupKey(account ? Number(account) : null);
		return async ({ update, result }) => {
			await update();
			// Expand the account the new holding went into so it's visible straight away.
			if (result.type === 'success') open[key] = true;
		};
	}}
	class="flex flex-col gap-3 rounded border p-4"
>
	<h3 class="font-medium">Add holding</h3>
	<div class="flex flex-col gap-1">
		<label for="holding-symbol">Symbol</label>
		<input id="holding-symbol" name="symbol" required class="rounded border px-2 py-1" />
	</div>
	<div class="flex flex-col gap-1">
		<label for="holding-name">Name</label>
		<input id="holding-name" name="name" required class="rounded border px-2 py-1" />
	</div>
	<div class="flex flex-col gap-1">
		<label for="holding-kind">Type</label>
		<select id="holding-kind" name="kind" class="rounded border px-2 py-1">
			<option value="equity">Equity</option>
			<option value="crypto">Crypto</option>
		</select>
	</div>
	<div class="flex flex-col gap-1">
		<label for="holding-category">Category</label>
		<select id="holding-category" name="categoryId" class="rounded border px-2 py-1">
			<option value="">Uncategorized</option>
			{#each categories as category (category.id)}
				<option value={category.id}>{category.name}</option>
			{/each}
		</select>
	</div>
	<div class="flex flex-col gap-1">
		<label for="holding-account">Account</label>
		<select id="holding-account" name="accountId" class="rounded border px-2 py-1">
			<option value="">No account</option>
			{#each accounts as account (account.id)}
				<option value={account.id}>{account.name}</option>
			{/each}
		</select>
	</div>
	<button type="submit">Add holding</button>
</form>
