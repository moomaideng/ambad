<script setup lang="ts">
import { RouterLink, useRoute } from "vue-router";

const route = useRoute();
</script>

<template>
	<header class="header">
		<div class="header-inner">
			<span class="wordmark">ambad</span>
			<span class="sep">/</span>
			<nav class="nav">
				<RouterLink
					to="/"
					class="nav-item"
					:class="{ active: route.path === '/' }"
				>
					Play
				</RouterLink>
				<RouterLink
					to="/debug"
					class="nav-item"
					:class="{ active: route.path === '/debug' }"
				>
					Debug
				</RouterLink>
			</nav>
		</div>
	</header>
</template>

<style scoped>
.header {
	border-bottom: 1px solid var(--border);
	background: var(--background);
}

.header-inner {
	max-width: 1080px;
	margin: 0 auto;
	height: 52px;
	padding: 0 20px;
	display: flex;
	align-items: center;
	gap: 10px;
}

.wordmark {
	font-weight: 600;
	font-size: 0.9rem;
	letter-spacing: -0.01em;
	color: var(--foreground);
}

.sep {
	color: #3f3f46;
	user-select: none;
}

.nav {
	display: flex;
	align-items: center;
	gap: 2px;
}

.nav-item {
	padding: 5px 10px;
	border-radius: calc(var(--radius) - 2px);
	font-size: 0.8125rem;
	font-weight: 500;
	color: var(--muted-foreground);
	text-decoration: none;
	transition: color 120ms ease, background-color 120ms ease;
}

.nav-item:hover {
	color: var(--foreground);
}

.nav-item.active {
	color: var(--foreground);
	background: var(--muted);
}
</style>
