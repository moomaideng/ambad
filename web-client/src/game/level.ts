import type { LevelDefinition, SceneryProp, TileKind } from "./types";
import { TILE_SIZE } from "./types";

const LEVEL_HEIGHT = 15;

function createEmptyGrid(width: number): TileKind[][] {
	const grid: TileKind[][] = [];
	for (let y = 0; y < LEVEL_HEIGHT; y++) {
		const row: TileKind[] = [];
		for (let x = 0; x < width; x++) {
			row.push(".");
		}
		grid.push(row);
	}
	return grid;
}

function setTile(grid: TileKind[][], x: number, y: number, tile: TileKind): void {
	const row = grid[y];
	if (!row || x < 0 || x >= row.length) return;
	row[x] = tile;
}

function fillRect(
	grid: TileKind[][],
	x0: number,
	y0: number,
	w: number,
	h: number,
	tile: TileKind,
): void {
	for (let y = y0; y < y0 + h; y++) {
		for (let x = x0; x < x0 + w; x++) {
			setTile(grid, x, y, tile);
		}
	}
}

function addPipe(grid: TileKind[][], tx: number, height: number): void {
	const topY = 13 - height;
	setTile(grid, tx, topY, "[");
	setTile(grid, tx + 1, topY, "]");
	for (let y = topY + 1; y < 13; y++) {
		setTile(grid, tx, y, "(");
		setTile(grid, tx + 1, y, ")");
	}
}

function addStairUp(grid: TileKind[][], startX: number, steps: number): void {
	for (let i = 0; i < steps; i++) {
		for (let h = 0; h <= i; h++) {
			setTile(grid, startX + i, 12 - h, "H");
		}
	}
}

function addStairDown(grid: TileKind[][], startX: number, steps: number): void {
	for (let i = 0; i < steps; i++) {
		const colHeight = steps - i;
		for (let h = 0; h < colHeight; h++) {
			setTile(grid, startX + i, 12 - h, "H");
		}
	}
}

/**
 * Classic Super Mario Bros. World 1-1 inspired course (210 tiles wide).
 */
export function buildWorld1_1(): LevelDefinition {
	const width = 212;
	const grid = createEmptyGrid(width);

	// Ground floor (rows 13 & 14) with 3 classic pits
	fillRect(grid, 0, 13, 69, 2, "G");
	// Pit 1: 69..70 (2 tiles)
	fillRect(grid, 71, 13, 15, 2, "G");
	// Pit 2: 86..88 (3 tiles)
	fillRect(grid, 89, 13, 64, 2, "G");
	// Pit 3: 153..154 (2 tiles)
	fillRect(grid, 155, 13, 57, 2, "G");

	// Opening ? block & Brick-?-Brick-?-Brick formation (with Mushroom!)
	setTile(grid, 16, 9, "?");
	setTile(grid, 20, 9, "B");
	setTile(grid, 21, 9, "M"); // Super Mushroom!
	setTile(grid, 22, 9, "B");
	setTile(grid, 23, 9, "?");
	setTile(grid, 24, 9, "B");
	setTile(grid, 22, 5, "?");

	// Iconic 4 pipes of increasing height
	addPipe(grid, 28, 2);
	addPipe(grid, 38, 3);
	addPipe(grid, 46, 4);
	addPipe(grid, 57, 4);

	// Floating coin arc over first pipe pair
	setTile(grid, 33, 8, "C");
	setTile(grid, 34, 7, "C");
	setTile(grid, 35, 8, "C");

	// High & low brick stretch after Pit 1
	setTile(grid, 77, 9, "B");
	setTile(grid, 78, 9, "M"); // Second mushroom chance
	setTile(grid, 79, 9, "B");
	fillRect(grid, 80, 5, 8, 1, "B");
	setTile(grid, 83, 3, "C");
	setTile(grid, 84, 3, "C");
	setTile(grid, 85, 3, "C");

	// After Pit 2: elevated runway + lower ? block
	fillRect(grid, 91, 5, 3, 1, "B");
	setTile(grid, 94, 5, "?");
	setTile(grid, 94, 9, "B");

	// Double brick + ? triad
	setTile(grid, 100, 9, "B");
	setTile(grid, 101, 9, "B");
	setTile(grid, 106, 9, "?");
	setTile(grid, 109, 9, "?");
	setTile(grid, 109, 5, "M");
	setTile(grid, 112, 9, "?");

	// Mid-level brick platforms with coin bonus
	setTile(grid, 118, 9, "B");
	fillRect(grid, 121, 5, 3, 1, "B");
	setTile(grid, 128, 5, "B");
	setTile(grid, 129, 5, "?");
	setTile(grid, 130, 5, "?");
	setTile(grid, 131, 5, "B");
	setTile(grid, 129, 9, "B");
	setTile(grid, 130, 9, "B");
	// Coin trail above
	setTile(grid, 129, 3, "C");
	setTile(grid, 130, 3, "C");

	// First pyramid staircase
	addStairUp(grid, 134, 4);
	addStairDown(grid, 140, 4);

	// Gap pyramid staircase over Pit 3
	addStairUp(grid, 148, 4);
	// Flat 5th column at height 4 before pit
	for (let h = 0; h < 4; h++) {
		setTile(grid, 152, 12 - h, "H");
	}
	addStairDown(grid, 155, 4);

	// Final pipe & brick-?-brick stretch
	addPipe(grid, 163, 2);
	setTile(grid, 168, 9, "B");
	setTile(grid, 169, 9, "B");
	setTile(grid, 170, 9, "?");
	setTile(grid, 171, 9, "B");
	addPipe(grid, 179, 2);

	// Grand 8-step flagpole staircase (with 2-wide top!)
	addStairUp(grid, 181, 8);
	for (let h = 0; h < 8; h++) {
		setTile(grid, 189, 12 - h, "H");
	}

	// Flagpole base block at tx = 198
	setTile(grid, 198, 12, "H");

	const enemies: LevelDefinition["enemies"] = [
		{ kind: "goomba", tx: 22, ty: 12 },
		{ kind: "goomba", tx: 41, ty: 12 },
		{ kind: "goomba", tx: 51, ty: 12 },
		{ kind: "goomba", tx: 53, ty: 12 },
		{ kind: "goomba", tx: 80, ty: 4 },
		{ kind: "goomba", tx: 82, ty: 4 },
		{ kind: "goomba", tx: 97, ty: 12 },
		{ kind: "goomba", tx: 99, ty: 12 },
		{ kind: "koopa", tx: 107, ty: 12 },
		{ kind: "goomba", tx: 114, ty: 12 },
		{ kind: "goomba", tx: 116, ty: 12 },
		{ kind: "goomba", tx: 124, ty: 12 },
		{ kind: "goomba", tx: 126, ty: 12 },
		{ kind: "goomba", tx: 174, ty: 12 },
		{ kind: "goomba", tx: 176, ty: 12 },
	];

	// Repeating classic NES overworld hills, bushes, and clouds
	const scenery: SceneryProp[] = [];
	for (let section = 0; section < 5; section++) {
		const base = section * 48 * TILE_SIZE;
		scenery.push(
			{ kind: "hill_lg", x: base + 0 * TILE_SIZE, y: 13 * TILE_SIZE },
			{ kind: "bush_lg", x: base + 11 * TILE_SIZE, y: 13 * TILE_SIZE },
			{ kind: "hill_sm", x: base + 16 * TILE_SIZE, y: 13 * TILE_SIZE },
			{ kind: "bush_sm", x: base + 23 * TILE_SIZE, y: 13 * TILE_SIZE },
			{ kind: "bush_lg", x: base + 41 * TILE_SIZE, y: 13 * TILE_SIZE },
			{ kind: "cloud_sm", x: base + 8 * TILE_SIZE, y: 2.5 * TILE_SIZE },
			{ kind: "cloud_sm", x: base + 19 * TILE_SIZE, y: 1.5 * TILE_SIZE },
			{ kind: "cloud_lg", x: base + 27 * TILE_SIZE, y: 2.5 * TILE_SIZE },
			{ kind: "cloud_lg", x: base + 36 * TILE_SIZE, y: 1.5 * TILE_SIZE },
		);
	}

	return {
		worldLabel: "1-1",
		theme: "overworld",
		width,
		height: LEVEL_HEIGHT,
		timeLimit: 400,
		spawnX: 3,
		spawnY: 12,
		flagX: 198,
		castleX: 202,
		tiles: grid,
		enemies,
		scenery,
	};
}

/**
 * Classic Underground World 1-2 inspired bonus stage (168 tiles wide).
 */
export function buildWorld1_2(): LevelDefinition {
	const width = 168;
	const grid = createEmptyGrid(width);

	// Ground with wider platforming pits
	fillRect(grid, 0, 13, 46, 2, "G");
	fillRect(grid, 49, 13, 28, 2, "G");
	fillRect(grid, 81, 13, 30, 2, "G");
	fillRect(grid, 115, 13, 53, 2, "G");

	// Underground brick ceiling across the cave
	fillRect(grid, 6, 1, 136, 1, "B");

	// Opening ? row with Mushroom + coins
	setTile(grid, 10, 9, "M");
	setTile(grid, 11, 9, "?");
	setTile(grid, 12, 9, "?");
	setTile(grid, 13, 9, "?");
	setTile(grid, 14, 9, "?");

	// Underground brick columns & stepping blocks
	fillRect(grid, 18, 10, 1, 3, "H");
	fillRect(grid, 22, 9, 1, 4, "H");
	fillRect(grid, 26, 8, 1, 5, "H");
	setTile(grid, 20, 7, "C");
	setTile(grid, 24, 6, "C");
	setTile(grid, 28, 6, "C");

	// Brick tunnel with coin room above
	fillRect(grid, 34, 8, 8, 1, "B");
	fillRect(grid, 35, 6, 6, 1, "C");

	// Floating brick bridge over pit 1 (46..48)
	fillRect(grid, 46, 9, 3, 1, "B");
	setTile(grid, 47, 7, "C");

	// Pipe trio & brick canopy
	addPipe(grid, 55, 3);
	addPipe(grid, 63, 4);
	addPipe(grid, 71, 2);
	fillRect(grid, 58, 6, 4, 1, "B");
	setTile(grid, 59, 6, "?");
	setTile(grid, 60, 6, "?");

	// Pit 2 with stepped brick platforms (77..80)
	fillRect(grid, 77, 10, 2, 1, "H");
	fillRect(grid, 79, 8, 2, 1, "H");
	setTile(grid, 79, 6, "C");
	setTile(grid, 80, 6, "C");

	// Koopa gauntlet & mushroom block
	fillRect(grid, 88, 9, 6, 1, "B");
	setTile(grid, 90, 9, "M");
	setTile(grid, 92, 9, "?");
	fillRect(grid, 98, 7, 5, 1, "B");
	fillRect(grid, 99, 5, 3, 1, "C");

	// Pit 3 bridge
	fillRect(grid, 111, 9, 4, 1, "B");

	// Exit staircase & flagpole
	addPipe(grid, 124, 3);
	addStairUp(grid, 136, 8);
	for (let h = 0; h < 8; h++) {
		setTile(grid, 144, 12 - h, "H");
	}
	setTile(grid, 154, 12, "H");

	const enemies: LevelDefinition["enemies"] = [
		{ kind: "goomba", tx: 15, ty: 12 },
		{ kind: "goomba", tx: 17, ty: 12 },
		{ kind: "koopa", tx: 36, ty: 12 },
		{ kind: "goomba", tx: 40, ty: 12 },
		{ kind: "goomba", tx: 59, ty: 12 },
		{ kind: "koopa", tx: 67, ty: 12 },
		{ kind: "goomba", tx: 86, ty: 12 },
		{ kind: "koopa", tx: 93, ty: 12 },
		{ kind: "goomba", tx: 103, ty: 12 },
		{ kind: "goomba", tx: 105, ty: 12 },
		{ kind: "koopa", tx: 129, ty: 12 },
		{ kind: "goomba", tx: 132, ty: 12 },
	];

	return {
		worldLabel: "1-2",
		theme: "underground",
		width,
		height: LEVEL_HEIGHT,
		timeLimit: 400,
		spawnX: 3,
		spawnY: 12,
		flagX: 154,
		castleX: 158,
		tiles: grid,
		enemies,
		scenery: [],
	};
}

export const LEVELS: Array<() => LevelDefinition> = [
	buildWorld1_1,
	buildWorld1_2,
];
