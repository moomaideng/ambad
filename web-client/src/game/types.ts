export const TILE_SIZE = 16;
export const VIEW_WIDTH = 256;
export const VIEW_HEIGHT = 240;

export type TileKind =
	| "." // empty sky
	| "G" // ground block
	| "B" // destructible brick
	| "?" // question block (coin)
	| "M" // question block (mushroom)
	| "U" // used question block
	| "H" // hard stair block
	| "[" // pipe top-left
	| "]" // pipe top-right
	| "(" // pipe body-left
	| ")" // pipe body-right
	| "C"; // collectible floating coin

export type GameStatus =
	| "title"
	| "playing"
	| "dying"
	| "flagpole"
	| "stage_clear"
	| "game_over"
	| "victory";

export type PowerState = "small" | "big";

export type InputSource = "joystick" | "keyboard" | "idle";

export interface InputSnapshot {
	moveX: number; // -1..1
	jumpHeld: boolean;
	runHeld: boolean;
	duckHeld: boolean;
	startPressed: boolean;
	source: InputSource;
}

export interface GameHudSnapshot {
	score: number;
	highScore: number;
	coins: number;
	world: string;
	time: number;
	lives: number;
	status: GameStatus;
	powerState: PowerState;
	lastSfx: string;
}

export interface Player {
	x: number;
	y: number;
	vx: number;
	vy: number;
	w: number;
	h: number;
	facing: 1 | -1;
	onGround: boolean;
	power: PowerState;
	invulnTimer: number;
	coyoteTimer: number;
	jumpBufferTimer: number;
	walkFrame: number;
	walkTimer: number;
	skidding: boolean;
	ducking: boolean;
	stompCombo: number;
	deathTimer: number;
}

export type EnemyKind = "goomba" | "koopa";

export interface Enemy {
	id: number;
	kind: EnemyKind;
	x: number;
	y: number;
	vx: number;
	vy: number;
	w: number;
	h: number;
	alive: boolean;
	active: boolean;
	squished: boolean;
	squishTimer: number;
	inShell: boolean;
	shellSliding: boolean;
	facing: 1 | -1;
	animTimer: number;
	flipped: boolean;
}

export interface ItemEntity {
	id: number;
	kind: "mushroom";
	x: number;
	y: number;
	vx: number;
	vy: number;
	w: number;
	h: number;
	emergeY: number;
	emerging: boolean;
	collected: boolean;
}

export interface Particle {
	x: number;
	y: number;
	vx: number;
	vy: number;
	size: number;
	color: string;
	life: number;
	maxLife: number;
	gravity: number;
}

export interface CoinPop {
	x: number;
	y: number;
	vy: number;
	life: number;
}

export interface FloatingText {
	x: number;
	y: number;
	text: string;
	life: number;
	color: string;
}

export interface BlockBump {
	tx: number;
	ty: number;
	offsetY: number;
	timer: number;
}

export interface SceneryProp {
	kind: "hill_lg" | "hill_sm" | "bush_lg" | "bush_sm" | "cloud_lg" | "cloud_sm";
	x: number; // pixels
	y: number; // pixels
}

export interface LevelDefinition {
	worldLabel: string;
	theme: "overworld" | "underground";
	width: number; // in tiles
	height: number; // in tiles (15)
	timeLimit: number;
	spawnX: number; // tile x
	spawnY: number; // tile y
	flagX: number; // tile x
	castleX: number; // tile x
	tiles: TileKind[][];
	enemies: Array<{ kind: EnemyKind; tx: number; ty: number }>;
	scenery: SceneryProp[];
}
