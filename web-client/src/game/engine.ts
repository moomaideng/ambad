import type { RetroAudio } from "./audio";
import { LEVELS } from "./level";
import { createSpriteSheet, type SpriteSheet } from "./sprites";
import {
	TILE_SIZE,
	VIEW_HEIGHT,
	VIEW_WIDTH,
	type BlockBump,
	type CoinPop,
	type Enemy,
	type FloatingText,
	type GameHudSnapshot,
	type GameStatus,
	type InputSnapshot,
	type ItemEntity,
	type LevelDefinition,
	type Particle,
	type Player,
	type SceneryProp,
	type TileKind,
} from "./types";

const STEP = 1 / 60;
const GRAVITY_FALL = 1020;
const GRAVITY_HOLD = 520;
const JUMP_VELOCITY = -318;
const MAX_FALL_SPEED = 360;
const WALK_SPEED = 98;
const RUN_SPEED = 166;
const GROUND_ACCEL = 540;
const AIR_ACCEL = 360;
const GROUND_FRICTION = 520;
const SKID_DECEL = 900;
const COYOTE_TIME = 0.095;
const JUMP_BUFFER_TIME = 0.115;

const HIGH_SCORE_KEY = "ambad_mario_highscore";

const SOLID_TILES = new Set<TileKind>(["G", "B", "?", "M", "U", "H", "[", "]", "(", ")"]);

function isSolid(tile: TileKind): boolean {
	return SOLID_TILES.has(tile);
}

function aabbOverlap(
	ax: number,
	ay: number,
	aw: number,
	ah: number,
	bx: number,
	by: number,
	bw: number,
	bh: number,
): boolean {
	return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export interface EngineCallbacks {
	getInput: () => InputSnapshot;
	onHudUpdate: (hud: GameHudSnapshot) => void;
}

export class MarioEngine {
	private canvas: HTMLCanvasElement;
	private ctx: CanvasRenderingContext2D;
	private sprites: SpriteSheet;
	private audio: RetroAudio;
	private callbacks: EngineCallbacks;

	private rafId: number | null = null;
	private lastTimestamp = 0;
	private accumulator = 0;
	private animClock = 0;
	private hudSyncTimer = 0;

	private levelIndex = 0;
	private level: LevelDefinition;
	private status: GameStatus = "title";
	private score = 0;
	private highScore = 0;
	private coins = 0;
	private lives = 3;
	private timeLeft = 400;
	private lastSfx = "—";
	private ambientDarkness = 0; // 0 = bright, up to 0.55 if light sensor darkens scene

	private cameraX = 0;
	private prevJumpHeld = false;
	private prevStartPressed = false;
	private nextEntityId = 1;

	private player: Player;
	private enemies: Enemy[] = [];
	private items: ItemEntity[] = [];
	private particles: Particle[] = [];
	private coinPops: CoinPop[] = [];
	private floatingTexts: FloatingText[] = [];
	private blockBumps: BlockBump[] = [];

	// Flagpole & stage clear sequence state
	private flagY = 0;
	private flagPhase: "slide" | "walk" | "done" = "slide";
	private stageClearTimer = 0;

	constructor(
		canvas: HTMLCanvasElement,
		audio: RetroAudio,
		callbacks: EngineCallbacks,
	) {
		this.canvas = canvas;
		this.canvas.width = VIEW_WIDTH;
		this.canvas.height = VIEW_HEIGHT;
		const ctx = canvas.getContext("2d");
		if (!ctx) {
			throw new Error("Could not acquire 2D rendering context");
		}
		ctx.imageSmoothingEnabled = false;
		this.ctx = ctx;
		this.sprites = createSpriteSheet();
		this.audio = audio;
		this.callbacks = callbacks;

		try {
			const saved = Number(localStorage.getItem(HIGH_SCORE_KEY) ?? "0");
			if (!Number.isNaN(saved) && saved > 0) {
				this.highScore = saved;
			}
		} catch {
			// ignore storage errors
		}

		const firstBuilder = LEVELS[0];
		if (!firstBuilder) {
			throw new Error("No levels registered");
		}
		this.level = firstBuilder();
		this.player = this.createPlayer(this.level, "small");
		this.resetLevelEntities();
		this.emitHud();
	}

	public setLastSfxLabel(label: string): void {
		this.lastSfx = label;
	}

	public setAmbientLight(value: number): void {
		// Optional ambient light hook (0 = dark, 100 = bright)
		const normalized = Math.max(0, Math.min(100, value)) / 100;
		this.ambientDarkness = (1 - normalized) * 0.55;
	}

	public start(): void {
		if (this.rafId !== null) return;
		this.lastTimestamp = performance.now();
		const tick = (now: number) => {
			const rawDt = (now - this.lastTimestamp) / 1000;
			this.lastTimestamp = now;
			const dt = Math.min(rawDt, 0.05);
			this.accumulator += dt;

			while (this.accumulator >= STEP) {
				this.update(STEP);
				this.accumulator -= STEP;
			}

			this.render();
			this.rafId = requestAnimationFrame(tick);
		};
		this.rafId = requestAnimationFrame(tick);
	}

	public stop(): void {
		if (this.rafId !== null) {
			cancelAnimationFrame(this.rafId);
			this.rafId = null;
		}
	}

	public startNewGame(): void {
		this.audio.unlock();
		this.score = 0;
		this.coins = 0;
		this.lives = 3;
		this.levelIndex = 0;
		this.loadLevel(0, "small");
		this.status = "playing";
		this.emitHud();
	}

	public resetToTitle(): void {
		this.score = 0;
		this.coins = 0;
		this.lives = 3;
		this.levelIndex = 0;
		this.loadLevel(0, "small");
		this.status = "title";
		this.emitHud();
	}

	private loadLevel(index: number, keepPower: "small" | "big"): void {
		const builder = LEVELS[index] ?? LEVELS[0];
		if (!builder) return;
		this.levelIndex = index;
		this.level = builder();
		this.timeLeft = this.level.timeLimit;
		this.cameraX = 0;
		this.player = this.createPlayer(this.level, keepPower);
		this.resetLevelEntities();
	}

	private createPlayer(level: LevelDefinition, power: "small" | "big"): Player {
		const h = power === "big" ? 28 : 15;
		return {
			x: level.spawnX * TILE_SIZE,
			y: (level.spawnY + 1) * TILE_SIZE - h,
			vx: 0,
			vy: 0,
			w: 12,
			h,
			facing: 1,
			onGround: false,
			power,
			invulnTimer: 0,
			coyoteTimer: 0,
			jumpBufferTimer: 0,
			walkFrame: 0,
			walkTimer: 0,
			skidding: false,
			ducking: false,
			stompCombo: 0,
			deathTimer: 0,
		};
	}

	private resetLevelEntities(): void {
		this.enemies = this.level.enemies.map((e) => ({
			id: this.nextEntityId++,
			kind: e.kind,
			x: e.tx * TILE_SIZE,
			y: e.ty * TILE_SIZE,
			vx: -28,
			vy: 0,
			w: 14,
			h: 15,
			alive: true,
			active: false,
			squished: false,
			squishTimer: 0,
			inShell: false,
			shellSliding: false,
			facing: -1,
			animTimer: 0,
			flipped: false,
		}));
		this.items = [];
		this.particles = [];
		this.coinPops = [];
		this.floatingTexts = [];
		this.blockBumps = [];
		this.flagY = 3 * TILE_SIZE + 4;
		this.flagPhase = "slide";
		this.stageClearTimer = 0;
	}

	private addScore(points: number, popupX?: number, popupY?: number, label?: string): void {
		this.score += points;
		if (this.score > this.highScore) {
			this.highScore = this.score;
			try {
				localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
			} catch {
				// ignore storage errors
			}
		}
		if (popupX !== undefined && popupY !== undefined) {
			this.floatingTexts.push({
				x: popupX,
				y: popupY,
				text: label ?? String(points),
				life: 0.75,
				color: "#ffffff",
			});
		}
	}

	private addCoin(x: number, y: number): void {
		this.coins += 1;
		if (this.coins >= 100) {
			this.coins -= 100;
			this.lives += 1;
			this.floatingTexts.push({
				x,
				y: y - 10,
				text: "1UP",
				life: 1.0,
				color: "#80ff80",
			});
			this.audio.play("POWERUP");
		} else {
			this.audio.play("COIN");
		}
		this.addScore(200, x, y);
	}

	private getTile(tx: number, ty: number): TileKind {
		if (tx < 0 || tx >= this.level.width) return "H";
		if (ty < 0) return ".";
		if (ty >= this.level.height) return ".";
		return this.level.tiles[ty]?.[tx] ?? ".";
	}

	private setTile(tx: number, ty: number, tile: TileKind): void {
		const row = this.level.tiles[ty];
		if (!row || tx < 0 || tx >= this.level.width) return;
		row[tx] = tile;
	}

	private update(dt: number): void {
		this.animClock += dt;
		const input = this.callbacks.getInput();
		const jumpJustPressed = input.jumpHeld && !this.prevJumpHeld;
		const startJustPressed =
			(input.startPressed || jumpJustPressed) && !this.prevStartPressed;
		this.prevJumpHeld = input.jumpHeld;
		this.prevStartPressed = input.startPressed || input.jumpHeld;

		this.updateEffects(dt);

		if (this.status === "title") {
			if (startJustPressed) {
				this.startNewGame();
			}
			this.syncHudPeriodically(dt);
			return;
		}

		if (this.status === "game_over" || this.status === "victory") {
			if (startJustPressed) {
				this.startNewGame();
			}
			this.syncHudPeriodically(dt);
			return;
		}

		if (this.status === "dying") {
			this.updateDying(dt);
			this.syncHudPeriodically(dt);
			return;
		}

		if (this.status === "flagpole" || this.status === "stage_clear") {
			this.updateFlagpoleSequence(dt);
			this.syncHudPeriodically(dt);
			return;
		}

		// Playing state
		this.timeLeft = Math.max(0, this.timeLeft - dt * 2.2);
		if (this.timeLeft <= 0) {
			this.killPlayer();
			return;
		}

		this.updatePlayer(dt, input, jumpJustPressed);
		this.updateItems(dt);
		this.updateEnemies(dt);
		this.updateCamera();
		this.checkFlagpole();
		this.syncHudPeriodically(dt);
	}

	private syncHudPeriodically(dt: number): void {
		this.hudSyncTimer += dt;
		if (this.hudSyncTimer >= 0.08) {
			this.hudSyncTimer = 0;
			this.emitHud();
		}
	}

	private emitHud(): void {
		this.callbacks.onHudUpdate({
			score: this.score,
			highScore: this.highScore,
			coins: this.coins,
			world: this.level.worldLabel,
			time: Math.ceil(this.timeLeft),
			lives: this.lives,
			status: this.status,
			powerState: this.player.power,
			lastSfx: this.lastSfx,
		});
	}

	private updatePlayer(dt: number, input: InputSnapshot, jumpJustPressed: boolean): void {
		const p = this.player;

		if (p.invulnTimer > 0) {
			p.invulnTimer = Math.max(0, p.invulnTimer - dt);
		}

		if (jumpJustPressed) {
			p.jumpBufferTimer = JUMP_BUFFER_TIME;
		} else if (p.jumpBufferTimer > 0) {
			p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
		}

		if (p.onGround) {
			p.coyoteTimer = COYOTE_TIME;
			p.stompCombo = 0;
		} else if (p.coyoteTimer > 0) {
			p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
		}

		p.ducking = p.power === "big" && p.onGround && input.duckHeld;

		// Horizontal movement (walk vs explicit sprint via Shift or STM32 button)
		const move = p.ducking ? 0 : input.moveX;
		const absMove = Math.abs(move);
		const sprinting = input.runHeld;
		const topSpeed = (sprinting ? RUN_SPEED : WALK_SPEED) * Math.max(absMove, 0.35);

		p.skidding = false;
		if (absMove > 0.08) {
			const dir: 1 | -1 = move > 0 ? 1 : -1;
			const reversing = p.vx !== 0 && Math.sign(p.vx) !== dir;

			if (reversing && p.onGround && Math.abs(p.vx) > 35) {
				p.skidding = true;
				p.vx += dir * SKID_DECEL * dt;
			} else {
				const accel = p.onGround ? GROUND_ACCEL : AIR_ACCEL;
				p.vx += dir * accel * dt;
			}

			if (Math.abs(p.vx) > topSpeed) {
				p.vx = Math.sign(p.vx) * topSpeed;
			}
			p.facing = dir;
		} else {
			if (p.onGround) {
				const decel = GROUND_FRICTION * dt;
				if (Math.abs(p.vx) <= decel) {
					p.vx = 0;
				} else {
					p.vx -= Math.sign(p.vx) * decel;
				}
			} else {
				p.vx *= 0.992;
			}
		}

		// Jump with coyote time & jump buffer
		if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
			const speedBonus = Math.abs(p.vx) > 110 ? -22 : 0;
			p.vy = JUMP_VELOCITY + speedBonus;
			p.onGround = false;
			p.coyoteTimer = 0;
			p.jumpBufferTimer = 0;
			this.audio.play("JUMP");
		}

		// Variable jump height gravity
		const gravity = p.vy < 0 && input.jumpHeld ? GRAVITY_HOLD : GRAVITY_FALL;
		p.vy = Math.min(MAX_FALL_SPEED, p.vy + gravity * dt);

		// Move X & resolve solid tiles
		p.x += p.vx * dt;
		if (p.x < 0) {
			p.x = 0;
			p.vx = Math.max(0, p.vx);
		}
		this.resolvePlayerHorizontal();

		// Move Y & resolve solid tiles
		p.y += p.vy * dt;
		p.onGround = false;
		this.resolvePlayerVertical();

		// Check floating coins
		this.collectTouchedCoins();

		// Walk cycle animation
		if (p.onGround && Math.abs(p.vx) > 8) {
			p.walkTimer += dt * (Math.abs(p.vx) / 14);
			if (p.walkTimer >= 1) {
				p.walkTimer = 0;
				p.walkFrame = (p.walkFrame + 1) % 3;
			}
		} else {
			p.walkFrame = 0;
			p.walkTimer = 0;
		}

		// Pit fall death
		if (p.y > VIEW_HEIGHT + 16) {
			this.killPlayer();
		}
	}

	private resolvePlayerHorizontal(): void {
		const p = this.player;
		const topTy = Math.floor((p.y + 1) / TILE_SIZE);
		const botTy = Math.floor((p.y + p.h - 1) / TILE_SIZE);

		if (p.vx > 0) {
			const rightTx = Math.floor((p.x + p.w) / TILE_SIZE);
			for (let ty = topTy; ty <= botTy; ty++) {
				if (isSolid(this.getTile(rightTx, ty))) {
					p.x = rightTx * TILE_SIZE - p.w;
					p.vx = 0;
					return;
				}
			}
		} else if (p.vx < 0) {
			const leftTx = Math.floor(p.x / TILE_SIZE);
			for (let ty = topTy; ty <= botTy; ty++) {
				if (isSolid(this.getTile(leftTx, ty))) {
					p.x = (leftTx + 1) * TILE_SIZE;
					p.vx = 0;
					return;
				}
			}
		}
	}

	private resolvePlayerVertical(): void {
		const p = this.player;
		const leftTx = Math.floor((p.x + 1) / TILE_SIZE);
		const rightTx = Math.floor((p.x + p.w - 1) / TILE_SIZE);

		if (p.vy > 0) {
			const botTy = Math.floor((p.y + p.h) / TILE_SIZE);
			for (let tx = leftTx; tx <= rightTx; tx++) {
				if (isSolid(this.getTile(tx, botTy))) {
					p.y = botTy * TILE_SIZE - p.h;
					p.vy = 0;
					p.onGround = true;
					return;
				}
			}
		} else if (p.vy < 0) {
			const topTy = Math.floor(p.y / TILE_SIZE);
			// Pick the tile closest to Mario's horizontal center to bump
			const centerTx = Math.floor((p.x + p.w / 2) / TILE_SIZE);
			let hitTx: number | null = null;

			if (isSolid(this.getTile(centerTx, topTy))) {
				hitTx = centerTx;
			} else {
				for (let tx = leftTx; tx <= rightTx; tx++) {
					if (isSolid(this.getTile(tx, topTy))) {
						hitTx = tx;
						break;
					}
				}
			}

			if (hitTx !== null) {
				p.y = (topTy + 1) * TILE_SIZE;
				p.vy = 20;
				this.hitBlockFromBelow(hitTx, topTy);
			}
		}
	}

	private hitBlockFromBelow(tx: number, ty: number): void {
		const tile = this.getTile(tx, ty);
		const px = tx * TILE_SIZE;
		const py = ty * TILE_SIZE;

		// Flip any enemy standing directly on this bumped block
		for (const enemy of this.enemies) {
			if (!enemy.alive || enemy.squished) continue;
			if (
				aabbOverlap(
					px,
					py - 10,
					TILE_SIZE,
					10,
					enemy.x,
					enemy.y,
					enemy.w,
					enemy.h,
				)
			) {
				enemy.flipped = true;
				enemy.alive = false;
				enemy.vy = -190;
				enemy.vx = enemy.x < px ? -45 : 45;
				this.addScore(100, enemy.x, enemy.y);
				this.audio.play("STOMP");
			}
		}

		if (tile === "?") {
			this.setTile(tx, ty, "U");
			this.triggerBump(tx, ty);
			this.coinPops.push({ x: px, y: py - 8, vy: -195, life: 0.42 });
			this.addCoin(px, py - 12);
			return;
		}

		if (tile === "M") {
			this.setTile(tx, ty, "U");
			this.triggerBump(tx, ty);
			this.items.push({
				id: this.nextEntityId++,
				kind: "mushroom",
				x: px + 1,
				y: py,
				vx: 44,
				vy: 0,
				w: 14,
				h: 15,
				emergeY: py - 15,
				emerging: true,
				collected: false,
			});
			this.audio.play("BUMP");
			return;
		}

		if (tile === "B") {
			if (this.player.power === "big") {
				this.setTile(tx, ty, ".");
				this.spawnBrickShards(px, py);
				this.addScore(50);
				this.audio.play("BREAK");
			} else {
				this.triggerBump(tx, ty);
				this.audio.play("BUMP");
			}
			return;
		}

		this.audio.play("BUMP");
	}

	private triggerBump(tx: number, ty: number): void {
		this.blockBumps.push({ tx, ty, offsetY: -5, timer: 0.14 });
	}

	private spawnBrickShards(px: number, py: number): void {
		const color = this.level.theme === "underground" ? "#4898d8" : "#c84c0c";
		const dirs: Array<[number, number]> = [
			[-65, -240],
			[65, -240],
			[-45, -165],
			[45, -165],
		];
		for (const [vx, vy] of dirs) {
			this.particles.push({
				x: px + 5,
				y: py + 4,
				vx,
				vy,
				size: 5,
				color,
				life: 0.65,
				maxLife: 0.65,
				gravity: 780,
			});
		}
	}

	private collectTouchedCoins(): void {
		const p = this.player;
		const leftTx = Math.floor(p.x / TILE_SIZE);
		const rightTx = Math.floor((p.x + p.w) / TILE_SIZE);
		const topTy = Math.floor(p.y / TILE_SIZE);
		const botTy = Math.floor((p.y + p.h) / TILE_SIZE);

		for (let ty = topTy; ty <= botTy; ty++) {
			for (let tx = leftTx; tx <= rightTx; tx++) {
				if (this.getTile(tx, ty) === "C") {
					this.setTile(tx, ty, ".");
					this.addCoin(tx * TILE_SIZE, ty * TILE_SIZE);
				}
			}
		}
	}

	private updateItems(dt: number): void {
		const p = this.player;
		for (const item of this.items) {
			if (item.collected) continue;

			if (item.emerging) {
				item.y -= 32 * dt;
				if (item.y <= item.emergeY) {
					item.y = item.emergeY;
					item.emerging = false;
				}
			} else {
				item.vy = Math.min(MAX_FALL_SPEED, item.vy + GRAVITY_FALL * dt);
				item.x += item.vx * dt;
				// Horizontal wall bounce
				const checkTx =
					item.vx > 0
						? Math.floor((item.x + item.w) / TILE_SIZE)
						: Math.floor(item.x / TILE_SIZE);
				const midTy = Math.floor((item.y + item.h / 2) / TILE_SIZE);
				if (isSolid(this.getTile(checkTx, midTy))) {
					item.vx = -item.vx;
					item.x += item.vx * dt * 2;
				}

				item.y += item.vy * dt;
				const botTy = Math.floor((item.y + item.h) / TILE_SIZE);
				const leftTx = Math.floor((item.x + 1) / TILE_SIZE);
				const rightTx = Math.floor((item.x + item.w - 1) / TILE_SIZE);
				if (
					isSolid(this.getTile(leftTx, botTy)) ||
					isSolid(this.getTile(rightTx, botTy))
				) {
					item.y = botTy * TILE_SIZE - item.h;
					item.vy = 0;
				}
			}

			if (
				aabbOverlap(p.x, p.y, p.w, p.h, item.x, item.y, item.w, item.h)
			) {
				item.collected = true;
				this.powerUpPlayer();
				this.addScore(1000, item.x, item.y - 6, "1000");
			}
		}

		this.items = this.items.filter(
			(it) => !it.collected && it.y < VIEW_HEIGHT + 40,
		);
	}

	private powerUpPlayer(): void {
		const p = this.player;
		if (p.power === "small") {
			const oldBottom = p.y + p.h;
			p.power = "big";
			p.h = 28;
			p.y = oldBottom - p.h;
		}
		this.audio.play("POWERUP");
	}

	private updateEnemies(dt: number): void {
		const p = this.player;

		for (const e of this.enemies) {
			if (e.flipped) {
				e.vy += GRAVITY_FALL * dt;
				e.x += e.vx * dt;
				e.y += e.vy * dt;
				continue;
			}

			if (!e.alive) continue;

			if (e.squished) {
				e.squishTimer -= dt;
				if (e.squishTimer <= 0) {
					e.alive = false;
				}
				continue;
			}

			// Activate enemies just ahead of the viewport
			if (!e.active) {
				if (e.x < this.cameraX + VIEW_WIDTH + 32) {
					e.active = true;
				} else {
					continue;
				}
			}

			e.animTimer += dt;
			e.vy = Math.min(MAX_FALL_SPEED, e.vy + GRAVITY_FALL * dt);

			// Move X & bounce off walls
			e.x += e.vx * dt;
			if (e.vx !== 0) {
				const checkTx =
					e.vx > 0
						? Math.floor((e.x + e.w) / TILE_SIZE)
						: Math.floor(e.x / TILE_SIZE);
				const topTy = Math.floor((e.y + 2) / TILE_SIZE);
				const botTy = Math.floor((e.y + e.h - 2) / TILE_SIZE);
				if (
					isSolid(this.getTile(checkTx, topTy)) ||
					isSolid(this.getTile(checkTx, botTy))
				) {
					e.x = e.vx > 0 ? checkTx * TILE_SIZE - e.w : (checkTx + 1) * TILE_SIZE;
					e.vx = -e.vx;
					e.facing = e.vx >= 0 ? 1 : -1;
				}
			}

			// Move Y & land on floor
			e.y += e.vy * dt;
			const botTy = Math.floor((e.y + e.h) / TILE_SIZE);
			const leftTx = Math.floor((e.x + 2) / TILE_SIZE);
			const rightTx = Math.floor((e.x + e.w - 2) / TILE_SIZE);
			if (
				e.vy >= 0 &&
				(isSolid(this.getTile(leftTx, botTy)) ||
					isSolid(this.getTile(rightTx, botTy)))
			) {
				e.y = botTy * TILE_SIZE - e.h;
				e.vy = 0;
			}

			// Sliding Koopa shell knocks out other enemies
			if (e.inShell && e.shellSliding) {
				for (const other of this.enemies) {
					if (
						other.id === e.id ||
						!other.alive ||
						other.squished ||
						other.flipped
					) {
						continue;
					}
					if (
						aabbOverlap(
							e.x,
							e.y,
							e.w,
							e.h,
							other.x,
							other.y,
							other.w,
							other.h,
						)
					) {
						other.flipped = true;
						other.alive = false;
						other.vy = -180;
						other.vx = Math.sign(e.vx) * 60;
						this.addScore(200, other.x, other.y);
						this.audio.play("STOMP");
					}
				}
			}

			if (e.y > VIEW_HEIGHT + 32 || e.x < this.cameraX - 64) {
				e.alive = false;
				continue;
			}

			// Player collision
			if (aabbOverlap(p.x, p.y, p.w, p.h, e.x, e.y, e.w, e.h)) {
				const playerBottom = p.y + p.h;
				const stompZone = e.y + e.h * 0.58;
				const isStomp = p.vy > 0 && playerBottom <= stompZone + 6;

				if (e.inShell && !e.shellSliding) {
					// Kick stationary shell
					const kickDir: 1 | -1 =
						p.x + p.w / 2 < e.x + e.w / 2 ? 1 : -1;
					e.shellSliding = true;
					e.vx = kickDir * 215;
					e.x += kickDir * 4;
					this.audio.play("STOMP");
					this.addScore(400, e.x, e.y - 4);
					continue;
				}

				if (isStomp) {
					p.vy = -210;
					p.stompCombo = Math.min(4, p.stompCombo + 1);
					const comboPts = [100, 200, 400, 800, 1000][p.stompCombo - 1] ?? 100;
					this.addScore(comboPts, e.x, e.y - 4);
					this.audio.play("STOMP");

					if (e.kind === "goomba") {
						e.squished = true;
						e.squishTimer = 0.45;
						e.vx = 0;
					} else if (e.kind === "koopa") {
						if (!e.inShell) {
							e.inShell = true;
							e.shellSliding = false;
							e.vx = 0;
						} else {
							e.shellSliding = false;
							e.vx = 0;
						}
					}
				} else if (p.invulnTimer <= 0) {
					this.damagePlayer();
				}
			}
		}

		this.enemies = this.enemies.filter(
			(e) => (e.alive || e.flipped) && e.y < VIEW_HEIGHT + 80,
		);
	}

	private damagePlayer(): void {
		const p = this.player;
		if (p.power === "big") {
			const oldBottom = p.y + p.h;
			p.power = "small";
			p.h = 15;
			p.y = oldBottom - p.h;
			p.invulnTimer = 2.0;
			this.audio.play("BUMP");
			return;
		}
		this.killPlayer();
	}

	private killPlayer(): void {
		if (this.status === "dying") return;
		this.status = "dying";
		this.player.vx = 0;
		this.player.vy = -270;
		this.player.deathTimer = 0;
		this.audio.play("DIE");
		this.emitHud();
	}

	private updateDying(dt: number): void {
		const p = this.player;
		p.deathTimer += dt;
		if (p.deathTimer > 0.25) {
			p.vy += GRAVITY_FALL * dt;
			p.y += p.vy * dt;
		}

		if (p.deathTimer >= 2.2) {
			this.lives -= 1;
			if (this.lives <= 0) {
				this.status = "game_over";
			} else {
				this.loadLevel(this.levelIndex, "small");
				this.status = "playing";
			}
			this.emitHud();
		}
	}

	private updateCamera(): void {
		const target = this.player.x - VIEW_WIDTH * 0.42;
		const maxCam = this.level.width * TILE_SIZE - VIEW_WIDTH;
		this.cameraX = Math.max(0, Math.min(maxCam, target));
	}

	private checkFlagpole(): void {
		const flagPx = this.level.flagX * TILE_SIZE + 6;
		const p = this.player;
		if (p.x + p.w >= flagPx && p.x <= flagPx + 8 && p.y <= 13 * TILE_SIZE) {
			this.status = "flagpole";
			p.x = flagPx - p.w + 2;
			p.vx = 0;
			p.vy = 0;
			p.facing = 1;
			this.flagPhase = "slide";
			this.stageClearTimer = 0;

			// Height-based flagpole bonus (classic Mario!)
			const heightRatio = Math.max(
				0,
				Math.min(1, (12 * TILE_SIZE - p.y) / (9 * TILE_SIZE)),
			);
			const bonus =
				heightRatio > 0.85
					? 5000
					: heightRatio > 0.6
						? 2000
						: heightRatio > 0.35
							? 800
							: 400;
			this.addScore(bonus, flagPx + 6, p.y);
			this.audio.play("WIN");
			this.emitHud();
		}
	}

	private updateFlagpoleSequence(dt: number): void {
		const p = this.player;
		const poleBottomY = 12 * TILE_SIZE - p.h;
		const flagBottomY = 11 * TILE_SIZE;
		const castleDoorX = this.level.castleX * TILE_SIZE + 2 * TILE_SIZE;

		if (this.flagPhase === "slide") {
			let sliding = false;
			if (p.y < poleBottomY) {
				p.y = Math.min(poleBottomY, p.y + 115 * dt);
				sliding = true;
			}
			if (this.flagY < flagBottomY) {
				this.flagY = Math.min(flagBottomY, this.flagY + 115 * dt);
				sliding = true;
			}
			if (!sliding) {
				this.flagPhase = "walk";
				p.x += 10;
				p.onGround = true;
			}
			return;
		}

		if (this.flagPhase === "walk") {
			const groundY = 13 * TILE_SIZE - p.h;
			if (p.y < groundY) {
				p.vy = Math.min(MAX_FALL_SPEED, p.vy + GRAVITY_FALL * dt);
				p.y = Math.min(groundY, p.y + p.vy * dt);
			}
			p.vx = 62;
			p.x += p.vx * dt;
			p.walkTimer += dt * 7;
			if (p.walkTimer >= 1) {
				p.walkTimer = 0;
				p.walkFrame = (p.walkFrame + 1) % 3;
			}
			this.updateCamera();
			if (p.x >= castleDoorX) {
				this.flagPhase = "done";
				this.status = "stage_clear";
				this.stageClearTimer = 0;
				this.emitHud();
			}
			return;
		}

		// Convert remaining time into bonus score
		if (this.timeLeft > 0) {
			const tick = Math.min(this.timeLeft, dt * 120);
			this.timeLeft -= tick;
			this.addScore(Math.round(tick * 50));
			return;
		}

		this.stageClearTimer += dt;
		if (this.stageClearTimer >= 1.6) {
			const nextIndex = this.levelIndex + 1;
			if (nextIndex < LEVELS.length) {
				this.loadLevel(nextIndex, this.player.power);
				this.status = "playing";
			} else {
				this.status = "victory";
			}
			this.emitHud();
		}
	}

	private updateEffects(dt: number): void {
		for (const b of this.blockBumps) {
			b.timer -= dt;
			const progress = 1 - Math.max(0, b.timer) / 0.14;
			b.offsetY = -Math.sin(progress * Math.PI) * 5;
		}
		this.blockBumps = this.blockBumps.filter((b) => b.timer > 0);

		for (const c of this.coinPops) {
			c.vy += 680 * dt;
			c.y += c.vy * dt;
			c.life -= dt;
		}
		this.coinPops = this.coinPops.filter((c) => c.life > 0);

		for (const pt of this.particles) {
			pt.vy += pt.gravity * dt;
			pt.x += pt.vx * dt;
			pt.y += pt.vy * dt;
			pt.life -= dt;
		}
		this.particles = this.particles.filter((pt) => pt.life > 0);

		for (const ft of this.floatingTexts) {
			ft.y -= 26 * dt;
			ft.life -= dt;
		}
		this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
	}

	// ==================== RENDERING ====================

	private render(): void {
		const ctx = this.ctx;
		const camX = Math.floor(this.cameraX);

		// Sky fill
		ctx.fillStyle =
			this.level.theme === "underground" ? "#080810" : "#5c94fc";
		ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

		// Scenery layer
		if (this.level.theme === "overworld") {
			this.renderScenery(ctx, camX);
		}

		// Castle & Flagpole behind Mario
		this.renderFlagpoleAndCastle(ctx, camX);

		// Tile layer
		this.renderTiles(ctx, camX);

		// Coin pop animations
		const coinFrame =
			this.sprites.coinFrames[Math.floor(this.animClock * 16) % 4] ??
			this.sprites.coinFrames[0];
		if (coinFrame) {
			for (const c of this.coinPops) {
				ctx.drawImage(coinFrame, Math.floor(c.x - camX), Math.floor(c.y));
			}
		}

		// Items (Mushrooms)
		for (const item of this.items) {
			ctx.drawImage(
				this.sprites.mushroom,
				Math.floor(item.x - camX - 1),
				Math.floor(item.y),
			);
		}

		// Enemies
		this.renderEnemies(ctx, camX);

		// Player (hidden once walked into castle)
		if (!(this.status === "stage_clear" && this.flagPhase === "done")) {
			this.renderPlayer(ctx, camX);
		}

		// Brick debris particles
		for (const pt of this.particles) {
			ctx.fillStyle = pt.color;
			ctx.fillRect(Math.floor(pt.x - camX), Math.floor(pt.y), pt.size, pt.size);
			ctx.fillStyle = "#111111";
			ctx.strokeRect(
				Math.floor(pt.x - camX) + 0.5,
				Math.floor(pt.y) + 0.5,
				pt.size - 1,
				pt.size - 1,
			);
		}

		// Floating score popups
		ctx.font = "bold 7px monospace";
		ctx.textAlign = "center";
		for (const ft of this.floatingTexts) {
			const fx = Math.floor(ft.x - camX + 6);
			const fy = Math.floor(ft.y);
			ctx.fillStyle = "#000000";
			ctx.fillText(ft.text, fx + 1, fy + 1);
			ctx.fillStyle = ft.color;
			ctx.fillText(ft.text, fx, fy);
		}
		ctx.textAlign = "left";

		// Optional ambient light tint (for future light sensor)
		if (this.ambientDarkness > 0.02) {
			ctx.fillStyle = `rgba(4, 8, 28, ${this.ambientDarkness.toFixed(2)})`;
			ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
		}
	}

	private renderScenery(ctx: CanvasRenderingContext2D, camX: number): void {
		for (const prop of this.level.scenery) {
			const sx = Math.floor(prop.x - camX);
			if (sx < -96 || sx > VIEW_WIDTH + 32) continue;
			this.drawSceneryProp(ctx, prop, sx, Math.floor(prop.y));
		}
	}

	private drawSceneryProp(
		ctx: CanvasRenderingContext2D,
		prop: SceneryProp,
		x: number,
		y: number,
	): void {
		if (prop.kind === "hill_lg" || prop.kind === "hill_sm") {
			const w = prop.kind === "hill_lg" ? 80 : 48;
			const h = prop.kind === "hill_lg" ? 36 : 20;
			ctx.fillStyle = "#00a800";
			ctx.beginPath();
			ctx.moveTo(x, y);
			ctx.lineTo(x + w / 2 - 6, y - h);
			ctx.lineTo(x + w / 2 + 6, y - h);
			ctx.lineTo(x + w, y);
			ctx.closePath();
			ctx.fill();
			// Dark outline accents & classic hill spots
			ctx.fillStyle = "#005800";
			ctx.fillRect(x + w / 2 - 5, y - h + 6, 4, 5);
			ctx.fillRect(x + w / 2 + 6, y - h + 12, 4, 5);
			if (prop.kind === "hill_lg") {
				ctx.fillRect(x + w / 2 - 14, y - h + 18, 4, 5);
			}
			return;
		}

		if (prop.kind === "bush_lg" || prop.kind === "bush_sm") {
			const lobes = prop.kind === "bush_lg" ? 3 : 2;
			const w = lobes * 16 + 12;
			ctx.fillStyle = "#00a800";
			ctx.fillRect(x + 4, y - 10, w - 8, 10);
			ctx.fillStyle = "#80d010";
			for (let i = 0; i < lobes; i++) {
				ctx.fillRect(x + 4 + i * 16, y - 14, 14, 6);
				ctx.fillRect(x + 6 + i * 16, y - 16, 10, 4);
			}
			ctx.fillStyle = "#00a800";
			ctx.fillRect(x, y - 8, w, 8);
			return;
		}

		// Clouds
		const lobes = prop.kind === "cloud_lg" ? 3 : 2;
		const w = lobes * 16 + 8;
		ctx.fillStyle = "#ffffff";
		ctx.fillRect(x + 2, y + 6, w - 4, 10);
		for (let i = 0; i < lobes; i++) {
			ctx.fillRect(x + 4 + i * 14, y, 14, 10);
		}
		// Subtle light blue bottom shadow
		ctx.fillStyle = "#9cd8fc";
		ctx.fillRect(x + 3, y + 14, w - 6, 2);
	}

	private renderFlagpoleAndCastle(ctx: CanvasRenderingContext2D, camX: number): void {
		// Flagpole
		const poleX = this.level.flagX * TILE_SIZE + 6 - camX;
		if (poleX > -24 && poleX < VIEW_WIDTH + 24) {
			ctx.fillStyle = "#005800";
			ctx.fillRect(poleX + 1, 3 * TILE_SIZE, 3, 9 * TILE_SIZE);
			ctx.fillStyle = "#80d010";
			ctx.fillRect(poleX + 1, 3 * TILE_SIZE, 1, 9 * TILE_SIZE);
			// Golden orb top
			ctx.fillStyle = "#00a800";
			ctx.fillRect(poleX - 1, 3 * TILE_SIZE - 5, 7, 7);
			ctx.fillStyle = "#80d010";
			ctx.fillRect(poleX, 3 * TILE_SIZE - 4, 3, 3);
			// Triangular pennant flag
			const fy = Math.floor(this.flagY);
			ctx.fillStyle = "#80d010";
			ctx.beginPath();
			ctx.moveTo(poleX + 1, fy);
			ctx.lineTo(poleX - 15, fy + 6);
			ctx.lineTo(poleX + 1, fy + 13);
			ctx.closePath();
			ctx.fill();
			ctx.fillStyle = "#005800";
			ctx.fillRect(poleX - 6, fy + 5, 3, 3);
		}

		// Classic brick castle
		const cx = this.level.castleX * TILE_SIZE - camX;
		const baseY = 13 * TILE_SIZE;
		if (cx > -96 && cx < VIEW_WIDTH + 32) {
			const wallColor = "#c84c0c";
			const lightBrick = "#fc9838";
			// Lower fortress body (5 tiles wide x 3 tiles tall)
			ctx.fillStyle = wallColor;
			ctx.fillRect(cx, baseY - 48, 80, 48);
			// Upper tower (3 tiles wide x 2 tiles tall)
			ctx.fillRect(cx + 16, baseY - 80, 48, 32);

			// Mortar grid lines
			ctx.fillStyle = "#000000";
			for (let row = 0; row < 10; row++) {
				const ly = baseY - row * 8;
				if (row < 6) {
					ctx.fillRect(cx, ly, 80, 1);
				} else {
					ctx.fillRect(cx + 16, ly, 48, 1);
				}
			}
			// Lower crenellations
			for (let i = 0; i < 5; i++) {
				ctx.fillStyle = wallColor;
				ctx.fillRect(cx + i * 16 + 2, baseY - 54, 12, 6);
				ctx.fillStyle = lightBrick;
				ctx.fillRect(cx + i * 16 + 2, baseY - 54, 12, 1);
			}
			// Upper crenellations
			for (let i = 0; i < 3; i++) {
				ctx.fillStyle = wallColor;
				ctx.fillRect(cx + 18 + i * 16, baseY - 86, 12, 6);
				ctx.fillStyle = lightBrick;
				ctx.fillRect(cx + 18 + i * 16, baseY - 86, 12, 1);
			}
			// Upper tower windows
			ctx.fillStyle = "#111111";
			ctx.fillRect(cx + 24, baseY - 68, 8, 14);
			ctx.fillRect(cx + 48, baseY - 68, 8, 14);
			// Arched castle doorway
			ctx.fillRect(cx + 32, baseY - 26, 16, 26);
			ctx.beginPath();
			ctx.arc(cx + 40, baseY - 26, 8, Math.PI, 0);
			ctx.fill();
		}
	}

	private renderTiles(ctx: CanvasRenderingContext2D, camX: number): void {
		const startTx = Math.max(0, Math.floor(camX / TILE_SIZE) - 1);
		const endTx = Math.min(
			this.level.width - 1,
			Math.ceil((camX + VIEW_WIDTH) / TILE_SIZE) + 1,
		);

		const isUnder = this.level.theme === "underground";
		const qFrameIdx = Math.floor(this.animClock * 6) % this.sprites.questionFrames.length;
		const cFrameIdx = Math.floor(this.animClock * 8) % this.sprites.coinFrames.length;

		for (let ty = 0; ty < this.level.height; ty++) {
			const row = this.level.tiles[ty];
			if (!row) continue;
			for (let tx = startTx; tx <= endTx; tx++) {
				const tile = row[tx];
				if (!tile || tile === ".") continue;

				let bumpY = 0;
				for (const b of this.blockBumps) {
					if (b.tx === tx && b.ty === ty) {
						bumpY = Math.round(b.offsetY);
						break;
					}
				}

				const dx = tx * TILE_SIZE - camX;
				const dy = ty * TILE_SIZE + bumpY;

				let img: HTMLCanvasElement | undefined;
				switch (tile) {
					case "G":
						img = isUnder ? this.sprites.groundUnder : this.sprites.groundOver;
						break;
					case "B":
						img = isUnder ? this.sprites.brickUnder : this.sprites.brickOver;
						break;
					case "H":
						img = isUnder ? this.sprites.hardUnder : this.sprites.hardOver;
						break;
					case "?":
					case "M":
						img = this.sprites.questionFrames[qFrameIdx];
						break;
					case "U":
						img = this.sprites.usedBlock;
						break;
					case "[":
						img = this.sprites.pipeTopL;
						break;
					case "]":
						img = this.sprites.pipeTopR;
						break;
					case "(":
						img = this.sprites.pipeBodyL;
						break;
					case ")":
						img = this.sprites.pipeBodyR;
						break;
					case "C":
						img = this.sprites.coinFrames[cFrameIdx];
						break;
				}

				if (img) {
					ctx.drawImage(img, dx, dy);
				}
			}
		}
	}

	private renderEnemies(ctx: CanvasRenderingContext2D, camX: number): void {
		for (const e of this.enemies) {
			const sx = Math.floor(e.x - camX - 1);
			const sy = Math.floor(e.y);
			if (sx < -24 || sx > VIEW_WIDTH + 24) continue;

			let sprite: HTMLCanvasElement;
			const frame = Math.floor(e.animTimer * 6) % 2;

			if (e.kind === "goomba") {
				sprite = e.squished
					? this.sprites.goombaFlat
					: frame === 0
						? this.sprites.goomba1
						: this.sprites.goomba2;
			} else {
				sprite = e.inShell
					? this.sprites.koopaShell
					: frame === 0
						? this.sprites.koopa1
						: this.sprites.koopa2;
			}

			ctx.save();
			if (e.flipped) {
				ctx.translate(sx + 8, sy + 8);
				ctx.scale(1, -1);
				ctx.drawImage(sprite, -8, -8);
			} else if (e.kind === "koopa" && !e.inShell && e.facing === -1) {
				ctx.translate(sx + 8, sy);
				ctx.scale(-1, 1);
				ctx.drawImage(sprite, -8, 0);
			} else {
				ctx.drawImage(sprite, sx, sy);
			}
			ctx.restore();
		}
	}

	private renderPlayer(ctx: CanvasRenderingContext2D, camX: number): void {
		const p = this.player;

		// Blink while invulnerable
		if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0) {
			return;
		}

		let sprite: HTMLCanvasElement;
		const isBig = p.power === "big";

		if (this.status === "dying") {
			sprite = this.sprites.marioDead;
		} else if (!p.onGround && this.status !== "flagpole") {
			sprite = isBig ? this.sprites.bigMarioJump : this.sprites.marioJump;
		} else if (p.ducking && isBig) {
			sprite = this.sprites.bigMarioDuck;
		} else if (p.skidding) {
			sprite = isBig ? this.sprites.bigMarioSkid : this.sprites.marioSkid;
		} else if (Math.abs(p.vx) > 8) {
			if (p.walkFrame === 0) {
				sprite = isBig ? this.sprites.bigMarioRun1 : this.sprites.marioRun1;
			} else if (p.walkFrame === 1) {
				sprite = isBig ? this.sprites.bigMarioRun2 : this.sprites.marioRun2;
			} else {
				sprite = isBig ? this.sprites.bigMarioIdle : this.sprites.marioIdle;
			}
		} else {
			sprite = isBig ? this.sprites.bigMarioIdle : this.sprites.marioIdle;
		}

		const drawX = Math.floor(p.x - camX - 2);
		const drawY = Math.floor(p.y + p.h - sprite.height);

		ctx.save();
		if (p.facing === -1) {
			ctx.translate(drawX + sprite.width / 2, drawY);
			ctx.scale(-1, 1);
			ctx.drawImage(sprite, -sprite.width / 2, 0);
		} else {
			ctx.drawImage(sprite, drawX, drawY);
		}
		ctx.restore();
	}
}
