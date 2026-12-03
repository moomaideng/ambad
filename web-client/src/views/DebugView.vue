<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import AppHeader from "../components/AppHeader.vue";
import { useDeviceSocket } from "../composables/useDeviceSocket";
import {
	formatJoystickPacket,
	parseSfxCommand,
} from "../protocol/deviceProtocol";

const sfxLog = ref<string[]>([]);

const { role, status, lastMessage, connect, send } = useDeviceSocket("device", {
	onMessage(msg) {
		const sfx = parseSfxCommand(msg);
		if (sfx) {
			sfxLog.value = [`${sfx.name} (${msg})`, ...sfxLog.value.slice(0, 5)];
		}
	},
});

const draft = ref("");
const simX = ref(0);
const simY = ref(0);
const simBtn = ref<0 | 1>(0);
const streaming = ref(false);
let streamTimer: number | null = null;
const padRef = ref<HTMLDivElement | null>(null);
const dragging = ref(false);

const stickDotStyle = computed(() => ({
	left: `${50 + (simX.value / 100) * 40}%`,
	top: `${50 - (simY.value / 100) * 40}%`,
}));

function sendDraft() {
	const msg = draft.value.trim();
	if (!msg) return;
	send(msg);
	draft.value = "";
}

function sendCurrentStick() {
	if (status.value !== "OPEN") return;
	send(formatJoystickPacket(simX.value, simY.value, simBtn.value));
}

function setStream(enabled: boolean) {
	streaming.value = enabled;
	if (streamTimer !== null) {
		clearInterval(streamTimer);
		streamTimer = null;
	}
	if (enabled) {
		streamTimer = window.setInterval(sendCurrentStick, 40);
	}
}

watch(role, (newRole) => {
	if (newRole !== "device" && streaming.value) {
		setStream(false);
	}
});

function updatePadFromPointer(e: PointerEvent) {
	const pad = padRef.value;
	if (!pad) return;
	const rect = pad.getBoundingClientRect();
	const cx = rect.left + rect.width / 2;
	const cy = rect.top + rect.height / 2;
	const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / (rect.width / 2)));
	const ny = Math.max(-1, Math.min(1, -(e.clientY - cy) / (rect.height / 2)));
	simX.value = Math.round(nx * 100);
	simY.value = Math.round(ny * 100);
	if (!streaming.value) sendCurrentStick();
}

function onPadDown(e: PointerEvent) {
	dragging.value = true;
	(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	updatePadFromPointer(e);
}

function onPadMove(e: PointerEvent) {
	if (!dragging.value) return;
	updatePadFromPointer(e);
}

function onPadUp() {
	dragging.value = false;
	simX.value = 0;
	simY.value = 0;
	if (!streaming.value) sendCurrentStick();
}

function setJump(down: boolean) {
	simBtn.value = down ? 1 : 0;
	if (!streaming.value) sendCurrentStick();
}

onUnmounted(() => {
	if (streamTimer !== null) clearInterval(streamTimer);
});
</script>

<template>
	<div class="shell">
		<AppHeader />

		<main class="container">
			<div class="toolbar">
				<div class="tabs" role="tablist">
					<button
						type="button"
						class="tab"
						:class="{ active: role === 'device' }"
						@click="role = 'device'"
					>
						device
					</button>
					<button
						type="button"
						class="tab"
						:class="{ active: role === 'web' }"
						@click="role = 'web'"
					>
						web
					</button>
				</div>
				<button
					v-if="status === 'CLOSED'"
					type="button"
					class="btn btn-outline btn-sm"
					@click="connect()"
				>
					Reconnect
				</button>
				<span v-else class="role-hint">
					{{ role === "device" ? "Sends to web" : "Sends to device" }}
				</span>
			</div>

			<section v-if="role === 'device'" class="card">
				<div class="card-header">
					<h2>Joystick</h2>
					<div class="stream-toggle">
						<span class="muted">25 Hz</span>
						<button
							type="button"
							role="switch"
							class="switch"
							:disabled="status !== 'OPEN'"
							:aria-checked="streaming"
							@click="setStream(!streaming)"
						>
							<span class="switch-thumb" />
						</button>
					</div>
				</div>

				<div class="sim-body">
					<div
						ref="padRef"
						class="sim-pad"
						@pointerdown="onPadDown"
						@pointermove="onPadMove"
						@pointerup="onPadUp"
						@pointercancel="onPadUp"
					>
						<div class="axis-h" />
						<div class="axis-v" />
						<div class="sim-dot" :style="stickDotStyle" />
					</div>

					<div class="sim-side">
						<button
							type="button"
							class="btn btn-primary jump-btn"
							@pointerdown="setJump(true)"
							@pointerup="setJump(false)"
							@pointerleave="setJump(false)"
						>
							Sprint
						</button>
						<code class="packet">{{ formatJoystickPacket(simX, simY, simBtn) }}</code>
					</div>
				</div>
			</section>

			<section class="card">
				<div class="card-header">
					<h2>Messages</h2>
				</div>

				<pre class="log-box">{{ lastMessage || "—" }}</pre>

				<div v-if="sfxLog.length > 0" class="chips">
					<span v-for="(item, i) in sfxLog" :key="i" class="chip">{{ item }}</span>
				</div>

				<div class="send-row">
					<input
						v-model="draft"
						class="input flex-1"
						placeholder="J,80,0,1"
						@keyup.enter="sendDraft"
					/>
					<button
						type="button"
						class="btn btn-outline"
						:disabled="status !== 'OPEN'"
						@click="sendDraft"
					>
						Send
					</button>
				</div>
			</section>
		</main>
	</div>
</template>

<style scoped>
.shell {
	min-height: 100vh;
	display: flex;
	flex-direction: column;
}

.container {
	max-width: 560px;
	width: 100%;
	margin: 0 auto;
	padding: 24px 20px;
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.toolbar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
}

.tabs {
	display: inline-flex;
	padding: 3px;
	border-radius: calc(var(--radius) - 1px);
	background: var(--muted);
	border: 1px solid var(--border);
}

.tab {
	border: 0;
	background: transparent;
	color: var(--muted-foreground);
	font-family: var(--font-mono);
	font-size: 0.75rem;
	font-weight: 500;
	padding: 5px 12px;
	border-radius: calc(var(--radius) - 3px);
	cursor: pointer;
	transition: background-color 120ms ease, color 120ms ease;
}

.tab.active {
	background: var(--background);
	color: var(--foreground);
}

.role-hint {
	font-size: 0.75rem;
	color: var(--muted-foreground);
}

.card {
	background: var(--card);
	border: 1px solid var(--border);
	border-radius: var(--radius);
	padding: 16px;
}

.card-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 14px;
}

.card-header h2 {
	font-size: 0.8125rem;
	font-weight: 600;
}

.stream-toggle {
	display: flex;
	align-items: center;
	gap: 8px;
}

.muted {
	font-size: 0.75rem;
	font-family: var(--font-mono);
	color: var(--muted-foreground);
}

.sim-body {
	display: flex;
	align-items: center;
	gap: 20px;
	flex-wrap: wrap;
}

.sim-pad {
	position: relative;
	width: 132px;
	height: 132px;
	border-radius: 50%;
	background: var(--background);
	border: 1px solid var(--border);
	touch-action: none;
	cursor: grab;
	flex-shrink: 0;
}

.sim-pad:active {
	cursor: grabbing;
}

.axis-h,
.axis-v {
	position: absolute;
	background: #1f1f23;
	pointer-events: none;
}

.axis-h {
	left: 10px;
	right: 10px;
	top: 50%;
	height: 1px;
}

.axis-v {
	top: 10px;
	bottom: 10px;
	left: 50%;
	width: 1px;
}

.sim-dot {
	position: absolute;
	width: 24px;
	height: 24px;
	border-radius: 50%;
	background: var(--foreground);
	transform: translate(-50%, -50%);
	pointer-events: none;
}

.sim-side {
	flex: 1;
	display: flex;
	flex-direction: column;
	gap: 10px;
}

.jump-btn {
	height: 40px;
}

.packet {
	font-family: var(--font-mono);
	font-size: 0.75rem;
	color: var(--muted-foreground);
	padding: 6px 10px;
	background: var(--background);
	border: 1px solid var(--border);
	border-radius: calc(var(--radius) - 2px);
	text-align: center;
}

.log-box {
	font-family: var(--font-mono);
	font-size: 0.8125rem;
	padding: 10px 12px;
	background: var(--background);
	border: 1px solid var(--border);
	border-radius: calc(var(--radius) - 2px);
	margin-bottom: 10px;
	overflow-x: auto;
}

.chips {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	margin-bottom: 10px;
}

.chip {
	font-family: var(--font-mono);
	font-size: 0.72rem;
	padding: 2px 8px;
	border-radius: 999px;
	border: 1px solid var(--border);
	background: var(--muted);
	color: var(--foreground);
}

.send-row {
	display: flex;
	gap: 8px;
}

.flex-1 {
	flex: 1;
}
</style>
