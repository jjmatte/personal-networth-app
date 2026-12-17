<script lang="ts">
	let { form } = $props();
	let submitting = $state(false);
</script>

<svelte:head>
	<title>Sign in · Networth</title>
</svelte:head>

<main class="grid min-h-screen place-items-center bg-canvas px-6">
	<form
		method="POST"
		onsubmit={() => (submitting = true)}
		class="card flex w-full max-w-sm flex-col gap-4 p-8"
	>
		<div class="flex items-center gap-2.5">
			<span class="grid h-7 w-7 place-items-center rounded-full bg-ink text-sm font-semibold text-white">◆</span>
			<h1 class="text-xl">Networth</h1>
		</div>
		<div class="flex flex-col gap-1">
			<label for="password" class="text-sm font-medium">Password</label>
			<!-- svelte-ignore a11y_autofocus -->
			<input
				id="password"
				name="password"
				type="password"
				autocomplete="current-password"
				required
				autofocus
				class="rounded border px-3 py-2"
			/>
		</div>
		{#if form?.error}
			<p class="rounded bg-red-100 p-2 text-sm text-red-900">{form.error}</p>
		{/if}
		<button
			type="submit"
			disabled={submitting}
			class="rounded bg-ink px-3 py-2 font-medium text-white hover:opacity-90 disabled:opacity-60"
		>
			{submitting ? 'Signing in…' : 'Sign in'}
		</button>
	</form>
</main>
