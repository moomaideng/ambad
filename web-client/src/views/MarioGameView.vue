<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import AppHeader from "../components/AppHeader.vue";
import { useGameController } from "../composables/useGameController";
import { RetroAudio } from "../game/audio";
import { MarioEngine } from "../game/engine";
import type { GameHudSnapshot } from "../game/types";

const canvasRef = ref<HTMLCanvasElement | null>(null);
let engine: MarioEngine | null = null;
let audio: RetroAudio | null = null;

interface ScoreEntry {
	id: number;
	name: string;
	score: number;
	world: string;
	created_at: string;
}

const playerName = ref("Player");
const topScores = ref<ScoreEntry[]>([]);

async function loadTopScores(): Promise<void> {
	try {
		const res = await fetch("/api/scores");
		if (res.ok) {
			topScores.value = (await res.json()) as ScoreEntry[];
		}
	} catch {
		// Offline/local Vite-only dev without worker should fail silently.
	}
}

async function submitScore(score: number, world: string): Promise<void> {
	if (score <= 0) return;
	try {
		const res = await fetch("/api/scores", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				name: playerName.value.trim() || "Player",
				score,
				world,
			}),
		});
		if (res.ok) {
			topScores.value = (await res.json()) as ScoreEntry[];
		}
	} catch {
		// Ignore transient network errors; local highScore still updates in engine.
	}
}

const hud = ref<GameHudSnapshot>({
	score: 0,
	highScore: 0,
	coins: 0,
	world: "1-1",
	time: 400,
	lives: 3,
	status: "title",
	powerState: "small",
	lastSfx: "—",
});

const controller = useGameController({
	onLightSensor(value) {
		engine?.setAmbientLight(value);
	},
});

const formattedScore = computed(() => String(hud.value.score).padStart(6, "0"));
const formattedHighScore = computed(() =>
	String(hud.value.highScore).padStart(6, "0"),
);
const formattedCoins = computed(() => String(hud.value.coins).padStart(2, "0"));
const formattedTime = computed(() => String(hud.value.time).padStart(3, "0"));

const stickDotStyle = computed(() => {
	const xPct = 50 + (controller.joyX.value / 100) * 38;
	const yPct = 50 - (controller.joyY.value / 100) * 38;
	return {
		left: `${xPct}%`,
		top: `${yPct}%`,
	};
});

function handleStart(): void {
	engine?.startNewGame();
}

function handleRestart(): void {
	engine?.resetToTitle();
}

function testSfx(name: "JUMP" | "COIN" | "WIN"): void {
	audio?.unlock();
	audio?.play(name);
}

onMounted(() => {
	void loadTopScores();

	const canvas = canvasRef.value;
	if (!canvas) return;

	audio = new RetroAudio({
		sendHardware: (cmd) => controller.sendHardwareCommand(cmd),
		isHardwareEnabled: () => controller.hardwareSfxEnabled.value,
		isBrowserAudioEnabled: () => controller.browserAudioEnabled.value,
		onSfxTriggered: (label) => {
			engine?.setLastSfxLabel(label);
			hud.value.lastSfx = label;
		},
	});

	engine = new MarioEngine(canvas, audio, {
		getInput: () => controller.getInputSnapshot(),
		onHudUpdate: (snapshot) => {
			hud.value = snapshot;
		},
	});

	engine.start();
});

onUnmounted(() => {
	engine?.stop();
	engine = null;
});

// Submit once per finished run when transitioning out of active play.
watch(
	() => hud.value.status,
	(next, prev) => {
		if (
			prev === "playing" &&
			(next === "game_over" || next === "victory")
		) {
			void submitScore(hud.value.score, hud.value.world);
		}
	},
);
</script>

<template>
	<div class="shell">
		<AppHeader />

		<main class="container">
			<section class="stage">
				<div class="viewport">
					<div class="hud">
						<div class="hud-cell">
							<span class="hud-k">SCORE</span>
							<span class="hud-v">{{ formattedScore }}</span>
						</div>
						<div class="hud-cell">
							<span class="hud-k">COINS</span>
							<span class="hud-v">×{{ formattedCoins }}</span>
						</div>
						<div class="hud-cell">
							<span class="hud-k">WORLD</span>
							<span class="hud-v">{{ hud.world }}</span>
						</div>
						<div class="hud-cell">
							<span class="hud-k">TIME</span>
							<span class="hud-v">{{ formattedTime }}</span>
						</div>
						<div class="hud-cell">
							<span class="hud-k">LIVES</span>
							<span class="hud-v">×{{ hud.lives }}</span>
						</div>
					</div>

					<canvas ref="canvasRef" class="canvas" />

					<div v-if="hud.status === 'title'" class="overlay">
						<div class="dialog">
							<h1 class="dialog-title">Super Mario</h1>
							<p class="dialog-sub">Best {{ formattedHighScore }}</p>
							<button type="button" class="btn btn-primary" @click="handleStart">
								Start
							</button>
							<p class="dialog-keys">Stick Up Jump · Btn / Shift Sprint</p>
						</div>
					</div>

					<div v-else-if="hud.status === 'game_over'" class="overlay">
						<div class="dialog">
							<h2 class="dialog-title">Game Over</h2>
							<p class="dialog-sub">
								Score {{ formattedScore }} · Best {{ formattedHighScore }}
							</p>
							<button type="button" class="btn btn-primary" @click="handleStart">
								Retry
							</button>
						</div>
					</div>

					<div v-else-if="hud.status === 'victory'" class="overlay">
						<div class="dialog">
							<h2 class="dialog-title">Course Clear</h2>
							<p class="dialog-sub">
								Score {{ formattedScore }} · Best {{ formattedHighScore }}
							</p>
							<button type="button" class="btn btn-primary" @click="handleStart">
								Play Again
							</button>
						</div>
					</div>
				</div>
			</section>

			<aside class="sidebar">
				<section class="card">
					<div class="card-header">
						<h2>Controller</h2>
						<span class="meta" :class="{ live: controller.deviceActive.value }">
							{{ controller.deviceActive.value ? `${controller.packetHz.value} Hz` : "Idle" }}
						</span>
					</div>

					<div class="stick-wrap">
						<div class="stick-pad">
							<div class="axis-h" />
							<div class="axis-v" />
							<div
								class="stick-dot"
								:class="{ pressed: controller.joyBtn.value === 1 }"
								:style="stickDotStyle"
							/>
						</div>

						<div class="metrics">
							<div class="metric">
								<span>X</span>
								<code>{{ controller.joyX.value }}</code>
							</div>
							<div class="metric">
								<span>Y</span>
								<code>{{ controller.joyY.value }}</code>
							</div>
							<div class="metric">
								<span>Btn</span>
								<code :class="{ on: controller.joyBtn.value === 1 }">
									{{ controller.joyBtn.value }}
								</code>
							</div>
						</div>
					</div>
				</section>

				<section class="card">
					<div class="card-header">
						<h2>Controls</h2>
					</div>

					<div class="switch-list">
						<div class="switch-row">
							<div class="switch-copy">
								<span>PC sound</span>
								<small>Play SFX in browser</small>
							</div>
							<button
								type="button"
								role="switch"
								class="switch"
								:aria-checked="controller.browserAudioEnabled.value"
								@click="
									controller.browserAudioEnabled.value =
										!controller.browserAudioEnabled.value
								"
							>
								<span class="switch-thumb" />
							</button>
						</div>

						<div class="switch-row">
							<div class="switch-copy">
								<span>STM32 speaker</span>
								<small>Send SFX to board</small>
							</div>
							<button
								type="button"
								role="switch"
								class="switch"
								:aria-checked="controller.hardwareSfxEnabled.value"
								@click="
									controller.hardwareSfxEnabled.value =
										!controller.hardwareSfxEnabled.value
								"
							>
								<span class="switch-thumb" />
							</button>
						</div>
					</div>

					<div class="divider" />

					<div class="sub-row">
						<span class="muted">Test sound</span>
						<div class="btn-group">
							<button
								type="button"
								class="btn btn-outline btn-sm"
								@click="testSfx('JUMP')"
							>
								Jump
							</button>
							<button
								type="button"
								class="btn btn-outline btn-sm"
								@click="testSfx('COIN')"
							>
								Coin
							</button>
							<button
								type="button"
								class="btn btn-outline btn-sm"
								@click="testSfx('WIN')"
							>
								Win
							</button>
						</div>
					</div>

					<div class="divider" />

					<button
						type="button"
						class="btn btn-secondary full"
						@click="handleRestart"
					>
						Restart
					</button>
				</section>

				<section class="card">
					<div class="card-header">
						<h2>Leaderboard</h2>
						<span class="meta">Top 5</span>
					</div>

					<label class="name-row">
						<span class="muted">Player</span>
						<input
							v-model="playerName"
							type="text"
							maxlength="20"
							placeholder="Player"
							class="name-input"
						/>
					</label>

					<ol v-if="topScores.length > 0" class="score-list">
						<li v-for="(entry, idx) in topScores" :key="entry.id" class="score-item">
							<span class="score-rank">#{{ idx + 1 }}</span>
							<span class="score-name">{{ entry.name }}</span>
							<span class="score-world">{{ entry.world }}</span>
							<code class="score-val">{{ String(entry.score).padStart(6, "0") }}</code>
						</li>
					</ol>
					<p v-else class="muted empty-scores">No cloud scores yet</p>
				</section>
			</aside>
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
	max-width: 1080px;
	width: 100%;
	margin: 0 auto;
	padding: 24px 20px;
	display: grid;
	grid-template-columns: minmax(0, 1fr) 264px;
	gap: 20px;
	align-items: start;
}

@media (max-width: 860px) {
	.container {
		grid-template-columns: 1fr;
	}
}

.viewport {
	position: relative;
	width: 100%;
	aspect-ratio: 256 / 240;
	background: #000;
	border: 1px solid var(--border);
	border-radius: var(--radius);
	overflow: hidden;
}

.canvas {
	width: 100%;
	height: 100%;
	display: block;
	image-rendering: pixelated;
	image-rendering: crisp-edges;
}

.hud {
	position: absolute;
	top: 0;
	left: 0;
	right: 0;
	display: grid;
	grid-template-columns: repeat(5, 1fr);
	padding: 10px 14px;
	pointer-events: none;
	z-index: 2;
	font-family: var(--font-mono);
	text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);
}

.hud-cell {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 1px;
}

.hud-k {
	font-size: clamp(0.58rem, 1.1vw, 0.7rem);
	font-weight: 600;
	letter-spacing: 0.06em;
	color: rgba(255, 255, 255, 0.85);
}

.hud-v {
	font-size: clamp(0.74rem, 1.4vw, 0.95rem);
	font-weight: 700;
	color: #fff;
}

.overlay {
	position: absolute;
	inset: 0;
	display: flex;
	align-items: center;
	justify-content: center;
	background: rgba(9, 9, 11, 0.68);
	backdrop-filter: blur(2px);
	z-index: 4;
	padding: 16px;
}

.dialog {
	background: var(--card);
	border: 1px solid var(--border);
	border-radius: var(--radius);
	padding: 24px 28px;
	width: 100%;
	max-width: 280px;
	text-align: center;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 10px;
}

.dialog-title {
	font-size: 1.125rem;
	font-weight: 600;
	letter-spacing: -0.02em;
}

.dialog-sub {
	font-size: 0.8125rem;
	color: var(--muted-foreground);
	font-family: var(--font-mono);
}

.dialog-keys {
	margin-top: 2px;
	font-size: 0.75rem;
	color: #71717a;
}

.sidebar {
	display: flex;
	flex-direction: column;
	gap: 14px;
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
	color: var(--foreground);
}

.meta {
	font-size: 0.75rem;
	font-family: var(--font-mono);
	color: var(--muted-foreground);
}

.meta.live {
	color: #22c55e;
}

.stick-wrap {
	display: flex;
	align-items: center;
	gap: 16px;
}

.stick-pad {
	position: relative;
	width: 84px;
	height: 84px;
	border-radius: 50%;
	background: var(--background);
	border: 1px solid var(--border);
	flex-shrink: 0;
}

.axis-h,
.axis-v {
	position: absolute;
	background: #1f1f23;
}

.axis-h {
	left: 8px;
	right: 8px;
	top: 50%;
	height: 1px;
}

.axis-v {
	top: 8px;
	bottom: 8px;
	left: 50%;
	width: 1px;
}

.stick-dot {
	position: absolute;
	width: 14px;
	height: 14px;
	border-radius: 50%;
	background: var(--foreground);
	transform: translate(-50%, -50%);
	transition: left 40ms linear, top 40ms linear, background-color 60ms ease;
}

.stick-dot.pressed {
	background: #ef4444;
}

.metrics {
	flex: 1;
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.metric {
	display: flex;
	justify-content: space-between;
	align-items: center;
	font-size: 0.75rem;
	color: var(--muted-foreground);
}

.metric code {
	font-family: var(--font-mono);
	color: var(--foreground);
}

.metric code.on {
	color: #ef4444;
}

.switch-list {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.switch-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
	font-size: 0.8125rem;
	color: var(--foreground);
}

.switch-copy {
	display: flex;
	flex-direction: column;
	gap: 1px;
}

.switch-copy small {
	font-size: 0.72rem;
	color: var(--muted-foreground);
}

.divider {
	height: 1px;
	background: var(--border);
	margin: 14px 0;
}

.sub-row {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.muted {
	font-size: 0.75rem;
	color: var(--muted-foreground);
}

.btn-group {
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	gap: 6px;
}

.full {
	width: 100%;
}

.name-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	margin-bottom: 12px;
}

.name-input {
	flex: 1;
	min-width: 0;
	padding: 5px 8px;
	border-radius: 6px;
	border: 1px solid var(--border);
	background: var(--background);
	color: var(--foreground);
	font-size: 0.8125rem;
}

.score-list {
	list-style: none;
	margin: 0;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.score-item {
	display: grid;
	grid-template-columns: 24px minmax(0, 1fr) auto auto;
	align-items: center;
	gap: 6px;
	font-size: 0.78rem;
}

.score-rank {
	color: var(--muted-foreground);
	font-family: var(--font-mono);
}

.score-name {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	color: var(--foreground);
}

.score-world {
	font-size: 0.7rem;
	color: var(--muted-foreground);
}

.score-val {
	font-family: var(--font-mono);
	color: var(--foreground);
}

.empty-scores {
	margin: 0;
}
</style>
