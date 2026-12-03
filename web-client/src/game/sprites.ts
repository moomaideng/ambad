export interface SpriteSheet {
	// Small Mario (16x16)
	marioIdle: HTMLCanvasElement;
	marioRun1: HTMLCanvasElement;
	marioRun2: HTMLCanvasElement;
	marioJump: HTMLCanvasElement;
	marioSkid: HTMLCanvasElement;
	marioDead: HTMLCanvasElement;
	// Big Mario (16x32)
	bigMarioIdle: HTMLCanvasElement;
	bigMarioRun1: HTMLCanvasElement;
	bigMarioRun2: HTMLCanvasElement;
	bigMarioJump: HTMLCanvasElement;
	bigMarioSkid: HTMLCanvasElement;
	bigMarioDuck: HTMLCanvasElement;
	// Enemies
	goomba1: HTMLCanvasElement;
	goomba2: HTMLCanvasElement;
	goombaFlat: HTMLCanvasElement;
	koopa1: HTMLCanvasElement;
	koopa2: HTMLCanvasElement;
	koopaShell: HTMLCanvasElement;
	// Items
	mushroom: HTMLCanvasElement;
	coinFrames: HTMLCanvasElement[];
	// Tiles (overworld & underground)
	groundOver: HTMLCanvasElement;
	groundUnder: HTMLCanvasElement;
	brickOver: HTMLCanvasElement;
	brickUnder: HTMLCanvasElement;
	hardOver: HTMLCanvasElement;
	hardUnder: HTMLCanvasElement;
	questionFrames: HTMLCanvasElement[];
	usedBlock: HTMLCanvasElement;
	pipeTopL: HTMLCanvasElement;
	pipeTopR: HTMLCanvasElement;
	pipeBodyL: HTMLCanvasElement;
	pipeBodyR: HTMLCanvasElement;
}

const PALETTE: Record<string, string> = {
	R: "#e52521", // Mario red
	B: "#6b4423", // Brown hair/shoes/goomba
	S: "#ffb888", // Skin peach
	L: "#2050e8", // Blue overalls
	Y: "#fbd000", // Yellow button/gold
	W: "#ffffff", // White
	K: "#111111", // Black
	G: "#00a800", // Koopa green
	H: "#80d010", // Light green highlight
	T: "#f8d878", // Tan/cream
	O: "#d86008", // Orange shade
	C: "#9c4a00", // Dark amber
};

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext("2d");
	if (!ctx) {
		throw new Error("Could not create 2D context for sprite canvas");
	}
	ctx.imageSmoothingEnabled = false;
	return [canvas, ctx];
}

function fromPixels(rows: string[], palette: Record<string, string> = PALETTE): HTMLCanvasElement {
	const h = rows.length;
	const w = rows[0]?.length ?? 16;
	let lastNonEmpty = -1;
	for (let y = 0; y < h; y++) {
		const row = rows[y];
		if (row && /[^.]/.test(row)) {
			lastNonEmpty = y;
		}
	}
	const yShift = lastNonEmpty >= 0 ? h - 1 - lastNonEmpty : 0;

	const [canvas, ctx] = makeCanvas(w, h);
	for (let y = 0; y < h; y++) {
		const row = rows[y];
		if (!row) continue;
		const destY = y + yShift;
		if (destY < 0 || destY >= h) continue;
		for (let x = 0; x < row.length; x++) {
			const ch = row[x];
			if (!ch || ch === ".") continue;
			const color = palette[ch];
			if (!color) continue;
			ctx.fillStyle = color;
			ctx.fillRect(x, destY, 1, 1);
		}
	}
	return canvas;
}

function createGroundTile(base: string, light: string, dark: string): HTMLCanvasElement {
	const [canvas, ctx] = makeCanvas(16, 16);
	ctx.fillStyle = base;
	ctx.fillRect(0, 0, 16, 16);
	// Highlight top & left edges of stone blocks
	ctx.fillStyle = light;
	ctx.fillRect(1, 0, 9, 1);
	ctx.fillRect(11, 0, 4, 1);
	ctx.fillRect(0, 1, 1, 6);
	ctx.fillRect(10, 1, 1, 6);
	ctx.fillRect(1, 8, 5, 1);
	ctx.fillRect(7, 8, 8, 1);
	ctx.fillRect(0, 9, 1, 6);
	ctx.fillRect(6, 9, 1, 6);
	// Dark mortar seams
	ctx.fillStyle = dark;
	ctx.fillRect(0, 7, 16, 1);
	ctx.fillRect(9, 0, 1, 7);
	ctx.fillRect(15, 0, 1, 7);
	ctx.fillRect(0, 15, 16, 1);
	ctx.fillRect(5, 8, 1, 7);
	ctx.fillRect(15, 8, 1, 7);
	// Corner chips
	ctx.fillRect(8, 6, 1, 1);
	ctx.fillRect(4, 14, 1, 1);
	return canvas;
}

function createBrickTile(base: string, light: string, mortar: string): HTMLCanvasElement {
	const [canvas, ctx] = makeCanvas(16, 16);
	ctx.fillStyle = base;
	ctx.fillRect(0, 0, 16, 16);
	ctx.fillStyle = light;
	ctx.fillRect(0, 0, 16, 1);
	ctx.fillRect(0, 4, 16, 1);
	ctx.fillRect(0, 8, 16, 1);
	ctx.fillRect(0, 12, 16, 1);
	ctx.fillStyle = mortar;
	ctx.fillRect(0, 3, 16, 1);
	ctx.fillRect(0, 7, 16, 1);
	ctx.fillRect(0, 11, 16, 1);
	ctx.fillRect(0, 15, 16, 1);
	// Vertical brick dividers staggered
	ctx.fillRect(7, 0, 1, 4);
	ctx.fillRect(15, 0, 1, 4);
	ctx.fillRect(3, 4, 1, 4);
	ctx.fillRect(11, 4, 1, 4);
	ctx.fillRect(7, 8, 1, 4);
	ctx.fillRect(15, 8, 1, 4);
	ctx.fillRect(3, 12, 1, 4);
	ctx.fillRect(11, 12, 1, 4);
	return canvas;
}

function createHardTile(base: string, light: string, dark: string): HTMLCanvasElement {
	const [canvas, ctx] = makeCanvas(16, 16);
	ctx.fillStyle = base;
	ctx.fillRect(0, 0, 16, 16);
	ctx.fillStyle = light;
	ctx.fillRect(0, 0, 15, 2);
	ctx.fillRect(0, 0, 2, 15);
	ctx.fillStyle = dark;
	ctx.fillRect(1, 14, 15, 2);
	ctx.fillRect(14, 1, 2, 15);
	ctx.fillRect(4, 4, 8, 8);
	ctx.fillStyle = base;
	ctx.fillRect(5, 5, 6, 6);
	return canvas;
}

function createQuestionTile(bg: string): HTMLCanvasElement {
	const [canvas, ctx] = makeCanvas(16, 16);
	ctx.fillStyle = "#111111";
	ctx.fillRect(0, 0, 16, 16);
	ctx.fillStyle = bg;
	ctx.fillRect(1, 1, 14, 14);
	// Bright rim top/left, dark bottom/right
	ctx.fillStyle = "#fce4a0";
	ctx.fillRect(1, 1, 13, 1);
	ctx.fillRect(1, 1, 1, 13);
	ctx.fillStyle = "#9c4a00";
	ctx.fillRect(1, 14, 14, 1);
	ctx.fillRect(14, 1, 1, 14);
	// Corner bolts
	ctx.fillStyle = "#111111";
	ctx.fillRect(2, 2, 1, 1);
	ctx.fillRect(13, 2, 1, 1);
	ctx.fillRect(2, 13, 1, 1);
	ctx.fillRect(13, 13, 1, 1);

	// Question mark shadow + white body
	const qPixels: Array<[number, number]> = [
		[5, 4], [6, 3], [7, 3], [8, 3], [9, 3], [10, 4], [10, 5], [10, 6],
		[9, 7], [8, 8], [7, 8], [7, 9],
		[7, 11], [7, 12],
	];
	ctx.fillStyle = "#6b3000";
	for (const [qx, qy] of qPixels) {
		ctx.fillRect(qx + 1, qy + 1, 2, 1);
	}
	ctx.fillStyle = "#fff8dc";
	for (const [qx, qy] of qPixels) {
		ctx.fillRect(qx, qy, 2, 1);
	}
	return canvas;
}

function createUsedBlock(): HTMLCanvasElement {
	const [canvas, ctx] = makeCanvas(16, 16);
	ctx.fillStyle = "#111111";
	ctx.fillRect(0, 0, 16, 16);
	ctx.fillStyle = "#9c6b42";
	ctx.fillRect(1, 1, 14, 14);
	ctx.fillStyle = "#c89464";
	ctx.fillRect(1, 1, 13, 1);
	ctx.fillRect(1, 1, 1, 13);
	ctx.fillStyle = "#5c3b1e";
	ctx.fillRect(1, 14, 14, 1);
	ctx.fillRect(14, 1, 1, 14);
	ctx.fillStyle = "#111111";
	ctx.fillRect(2, 2, 1, 1);
	ctx.fillRect(13, 2, 1, 1);
	ctx.fillRect(2, 13, 1, 1);
	ctx.fillRect(13, 13, 1, 1);
	return canvas;
}

function createPipeTile(isTop: boolean, isLeft: boolean): HTMLCanvasElement {
	const [canvas, ctx] = makeCanvas(16, 16);
	const dark = "#005800";
	const mid = "#00a800";
	const bright = "#80d010";
	const outline = "#111111";

	if (isLeft) {
		const x0 = isTop ? 0 : 2;
		ctx.fillStyle = outline;
		ctx.fillRect(x0, 0, 16 - x0, 16);
		ctx.fillStyle = mid;
		ctx.fillRect(x0 + 1, isTop ? 1 : 0, 15 - x0, isTop ? 14 : 16);
		// Vertical shine bars
		ctx.fillStyle = bright;
		ctx.fillRect(x0 + 2, isTop ? 2 : 0, 2, isTop ? 12 : 16);
		ctx.fillRect(x0 + 5, isTop ? 2 : 0, 4, isTop ? 12 : 16);
		ctx.fillStyle = dark;
		ctx.fillRect(x0 + 1, isTop ? 2 : 0, 1, isTop ? 12 : 16);
		if (isTop) {
			ctx.fillStyle = bright;
			ctx.fillRect(1, 1, 15, 1);
			ctx.fillStyle = outline;
			ctx.fillRect(0, 15, 16, 1);
		}
	} else {
		const w = isTop ? 16 : 14;
		ctx.fillStyle = outline;
		ctx.fillRect(0, 0, w, 16);
		ctx.fillStyle = mid;
		ctx.fillRect(0, isTop ? 1 : 0, w - 1, isTop ? 14 : 16);
		ctx.fillStyle = dark;
		ctx.fillRect(w - 5, isTop ? 2 : 0, 4, isTop ? 12 : 16);
		ctx.fillStyle = bright;
		ctx.fillRect(2, isTop ? 2 : 0, 1, isTop ? 12 : 16);
		if (isTop) {
			ctx.fillStyle = bright;
			ctx.fillRect(0, 1, w - 2, 1);
			ctx.fillStyle = outline;
			ctx.fillRect(0, 15, 16, 1);
		}
	}
	return canvas;
}

function createCoinFrame(widthPx: number): HTMLCanvasElement {
	const [canvas, ctx] = makeCanvas(16, 16);
	const x = Math.floor((16 - widthPx) / 2);
	ctx.fillStyle = "#111111";
	ctx.fillRect(x - 1, 2, widthPx + 2, 12);
	ctx.fillStyle = "#fbd000";
	ctx.fillRect(x, 3, widthPx, 10);
	ctx.fillStyle = "#fff8b0";
	ctx.fillRect(x, 3, Math.max(1, Math.floor(widthPx / 3)), 9);
	if (widthPx >= 6) {
		ctx.fillStyle = "#d87000";
		ctx.fillRect(x + Math.floor(widthPx / 2), 5, 1, 6);
	}
	return canvas;
}

const SMALL_MARIO_IDLE = [
	"....RRRRRR......",
	"...RRRRRRRRR....",
	"...BBBSSKS......",
	"..BSBSSSKS......",
	"..BSBBSSSKSSS...",
	"..BBSSSSKKKK....",
	"....SSSSSSS.....",
	"...RRLRRR.......",
	"..RRRLRRLRRR....",
	".RRRLLLLLRRR....",
	".SSLLYLTYLLSS...",
	".SSSLLLLLLSSS...",
	"..SSLLLLLLSS....",
	"...LLL..LLL.....",
	"..BBB....BBB....",
	".BBBB....BBBB...",
];

const SMALL_MARIO_RUN1 = [
	"....RRRRRR......",
	"...RRRRRRRRR....",
	"...BBBSSKS......",
	"..BSBSSSKS......",
	"..BSBBSSSKSSS...",
	"..BBSSSSKKKK....",
	"....SSSSSSS.....",
	"...RRRLRRR......",
	"..RRRLLLRRRSS...",
	"..SSLLLLLLSSS...",
	"..SSLYLLYL......",
	"....LLLLLL......",
	"...LLLL.LLL.....",
	"..BBB....BBB....",
	"..BBB.....BBB...",
	"................",
];

const SMALL_MARIO_RUN2 = [
	"....RRRRRR......",
	"...RRRRRRRRR....",
	"...BBBSSKS......",
	"..BSBSSSKS......",
	"..BSBBSSSKSSS...",
	"..BBSSSSKKKK....",
	"....SSSSSSS.....",
	"....RRLRRR......",
	"...RRRLLRRR.....",
	"...RLLLLLLR.....",
	"...SSLYLLSS.....",
	"....LLLLLL......",
	"....LL..LL......",
	"...BBB..BBB.....",
	"...BBB..BBB.....",
	"................",
];

const SMALL_MARIO_JUMP = [
	"....RRRRRR...SS.",
	"...RRRRRRRRR.SSS",
	"...BBBSSKS...RRR",
	"..BSBSSSKS..RRR.",
	"..BSBBSSSKSSRR..",
	"..BBSSSSKKKKR...",
	"....SSSSSSSR....",
	"..RRRLLLLRRR....",
	".RRRLLLLLL......",
	".SSLLLYLLYL.....",
	"..SSLLLLLLLL....",
	"....LLLLLLLL.BBB",
	"..BBBLLLLLL..BBB",
	".BBBB........... ",
	".BBB............",
	"................",
].map((r) => r.slice(0, 16));

const SMALL_MARIO_SKID = [
	".....RRRRRR.....",
	"...RRRRRRRRR....",
	"....SKSSBBB.....",
	"....SKSSSBSB....",
	"..SSSKSSSBBSB...",
	"...KKKKSSSSBB...",
	"....SSSSSSS.....",
	"...RRRLRRR......",
	"..RRRLLLRRR.....",
	"..SSLLLLLLSS....",
	"...SLLYYLLS.....",
	"...LLLLLLLL.....",
	"..LLLL..LLLL....",
	"..BBB....BBBB...",
	".BBB......BBB...",
	"................",
];

const SMALL_MARIO_DEAD = [
	"....RRRRRR......",
	"...RRRRRRRRR....",
	"...BBBSSKS......",
	"..BSBSSSKS......",
	"..BBSSSSKKK.....",
	"...SSKKKKSS.....",
	"..SSRRRRRRSS....",
	".SSRRRRRRRRSS...",
	".SS.LLLLLL.SS...",
	"....LYLLYL......",
	"...LLLLLLLL.....",
	"..BBB....BBB....",
	".BBBB....BBBB...",
	"................",
	"................",
	"................",
];

const BIG_MARIO_IDLE = [
	"....RRRRRR......",
	"...RRRRRRRRR....",
	"...RRRRRRRRRR...",
	"...BBBSSKS......",
	"..BSBSSSKS......",
	"..BSBBSSSKSSS...",
	"..BBSSSSKKKK....",
	"....SSSSSSS.....",
	"....SSSSSSS.....",
	"...RRLRRRLRR....",
	"..RRRLRRRLRRR...",
	"..RRRLRRRLRRR...",
	".RRRLLLLLLRRR...",
	".RRRLLLLLLRRR...",
	".SSLLLYLLYLSS...",
	".SSSLLLLLLSSS...",
	".SSSLLLLLLSSS...",
	"..SSLLLLLLSS....",
	"...LLLLLLLL.....",
	"...LLLLLLLL.....",
	"...LLLLLLLL.....",
	"...LLL..LLL.....",
	"...LLL..LLL.....",
	"...LLL..LLL.....",
	"..LLLL..LLLL....",
	"..LLL....LLL....",
	"..BBB....BBB....",
	"..BBB....BBB....",
	".BBBB....BBBB...",
	".BBBB....BBBB...",
	"................",
	"................",
];

const BIG_MARIO_RUN1 = [
	"....RRRRRR......",
	"...RRRRRRRRR....",
	"...RRRRRRRRRR...",
	"...BBBSSKS......",
	"..BSBSSSKS......",
	"..BSBBSSSKSSS...",
	"..BBSSSSKKKK....",
	"....SSSSSSS.....",
	"....SSSSSSS.....",
	"...RRRLRRRR.....",
	"..RRRLLLRRRSS...",
	"..RRRLLLRRRSSS..",
	"..SSLLLLLLSSS...",
	"..SSLLLLLL......",
	"...LLLYLLYL.....",
	"...LLLLLLLL.....",
	"...LLLLLLLL.....",
	"...LLLLLLLL.....",
	"...LLLL.LLLL....",
	"..LLLL...LLL....",
	"..LLL....LLLL...",
	"..LLL.....LLL...",
	".BBB......BBB...",
	".BBB......BBBB..",
	".BBBB.....BBBB..",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
];

const BIG_MARIO_RUN2 = [
	"....RRRRRR......",
	"...RRRRRRRRR....",
	"...RRRRRRRRRR...",
	"...BBBSSKS......",
	"..BSBSSSKS......",
	"..BSBBSSSKSSS...",
	"..BBSSSSKKKK....",
	"....SSSSSSS.....",
	"....SSSSSSS.....",
	"....RRLRRR......",
	"...RRRLLRRR.....",
	"...RRLLLLRR.....",
	"...RLLLLLLR.....",
	"...SSLYLLSS.....",
	"...SSLLLLSS.....",
	"....LLLLLL......",
	"....LLLLLL......",
	"....LLLLLL......",
	"....LL..LL......",
	"....LL..LL......",
	"...LLL..LLL.....",
	"...LLL..LLL.....",
	"...BBB..BBB.....",
	"...BBB..BBB.....",
	"..BBBB..BBBB....",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
];

const BIG_MARIO_JUMP = [
	"....RRRRRR...SS.",
	"...RRRRRRRRR.SSS",
	"...RRRRRRRRR.RRR",
	"...BBBSSKS..RRR.",
	"..BSBSSSKS..RRR.",
	"..BSBBSSSKSSRR..",
	"..BBSSSSKKKKR...",
	"....SSSSSSSR....",
	"....SSSSSSSR....",
	"..RRRLLLLRRR....",
	".RRRLLLLLLR.....",
	".RRRLLLLLL......",
	".SSLLLYLLYL.....",
	".SSSLLLLLLL.....",
	"..SSLLLLLLLL....",
	"....LLLLLLLL....",
	"...LLLLLLLLL....",
	"..LLLLLLLLLL.BBB",
	"..LLLLLLLLLL.BBB",
	"..BBB.LLLL...BBB",
	".BBBB.LLL.......",
	".BBBB...........",
	".BBB............",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
];

const BIG_MARIO_DUCK = [
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"....RRRRRR......",
	"...RRRRRRRRR....",
	"...BBBSSKS......",
	"..BSBSSSKS......",
	"..BSBBSSSKSSS...",
	"..BBSSSSKKKK....",
	"...RRRRRRRR.....",
	"..RRLLLLLLRR....",
	".SSLLLYLLYLSS...",
	".SSSLLLLLLSSS...",
	"..LLLLLLLLLL....",
	"..LLLL..LLLL....",
	".BBBB....BBBB...",
	".BBBB....BBBB...",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
];

const GOOMBA_1 = [
	"......BBBB......",
	".....BBBBBB.....",
	"....BBBBBBBB....",
	"...BBBBBBBBBB...",
	"..BBKKBBBBKKBB..",
	"..BBBWKBBKWBBB..",
	".BBBBWKBBKWBBBB.",
	".BBBBWWBBWWBBBB.",
	".BBBBBBBBBBBBBB.",
	"..BBBBTTTTBBBB..",
	"....TTTTTTTT....",
	"....TTTTTTTT....",
	"...KKTTTTTTKK...",
	"..KKKKTTTTKKKK..",
	"..KKKK....KKK...",
	"................",
];

const GOOMBA_2 = [
	"......BBBB......",
	".....BBBBBB.....",
	"....BBBBBBBB....",
	"...BBBBBBBBBB...",
	"..BBKKBBBBKKBB..",
	"..BBBWKBBKWBBB..",
	".BBBBWKBBKWBBBB.",
	".BBBBWWBBWWBBBB.",
	".BBBBBBBBBBBBBB.",
	"..BBBBTTTTBBBB..",
	"....TTTTTTTT....",
	"....TTTTTTTT....",
	"...KKTTTTTTKK...",
	"...KKKTTTTKKKK..",
	"....KKK..KKKK...",
	"................",
];

const GOOMBA_FLAT = [
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"................",
	"...BBBBBBBBBB...",
	".BBBBKKBBKKBBBB.",
	"BBBBBWKBBKWBBBBB",
	"BBBBBBBBBBBBBBBB",
	"..KKKKKKKKKKKK..",
	"..KKKKKKKKKKKK..",
	"................",
];

const KOOPA_1 = [
	".........TTT....",
	"........TTTTT...",
	"........TTKWT...",
	"........TTKWT...",
	"........TTTTTT..",
	".........TTTT...",
	"....GGGG.TTT....",
	"...GHGGGGTT.....",
	"..GHHGGGGTTT....",
	"..GHGGGGGGWT....",
	".GGGGGGGGGGW....",
	".GGGGGGGGGGW....",
	"..WWWWWWWWWW....",
	"...TTT..TTT.....",
	"..TTTT...TTT....",
	"..TTT....TTT....",
];

const KOOPA_2 = [
	".........TTT....",
	"........TTTTT...",
	"........TTKWT...",
	"........TTKWT...",
	"........TTTTTT..",
	".........TTTT...",
	"....GGGG.TTT....",
	"...GHGGGGTT.....",
	"..GHHGGGGTTT....",
	"..GHGGGGGGWT....",
	".GGGGGGGGGGW....",
	".GGGGGGGGGGW....",
	"..WWWWWWWWWW....",
	"....TTT.TTT.....",
	"....TTT.TTT.....",
	"...TTTT.TTT.....",
];

const KOOPA_SHELL = [
	"................",
	"................",
	"................",
	"................",
	"....KKKKKKKK....",
	"..KKGHGGGGGGKK..",
	".KGHGGGGGGGGGGK.",
	".KGHHGGGGGGGGGK.",
	"KGGHGGGGGGGGGGGK",
	"KGGGGGGGGGGGGGGK",
	"KGGGGGGGGGGGGGGK",
	".KWWWWWWWWWWWWK.",
	".KWWWWWWWWWWWWK.",
	"..KKKKKKKKKKKK..",
	"................",
	"................",
];

const MUSHROOM_PIXELS = [
	".....KKKKKK.....",
	"...KKRRRRRRKK...",
	"..KRRWWRRWWWRK..",
	".KRWWWWRRWWWWRK.",
	".KRWWWWRRWWWWRK.",
	"KRRWWRRRRRRWWRRK",
	"KRRRRRRRRRRRRRRK",
	"KRWWRRRRRRRRWWRK",
	"KWWWWKKKKKKWWWWK",
	".KKKKTTTTTTKKKK.",
	"...KTTKTTKTTK...",
	"...KTTKTTKTTK...",
	"...KTTTTTTTTK...",
	"....KTTTTTTK....",
	".....KKKKKK.....",
	"................",
];

export function createSpriteSheet(): SpriteSheet {
	return {
		marioIdle: fromPixels(SMALL_MARIO_IDLE),
		marioRun1: fromPixels(SMALL_MARIO_RUN1),
		marioRun2: fromPixels(SMALL_MARIO_RUN2),
		marioJump: fromPixels(SMALL_MARIO_JUMP),
		marioSkid: fromPixels(SMALL_MARIO_SKID),
		marioDead: fromPixels(SMALL_MARIO_DEAD),

		bigMarioIdle: fromPixels(BIG_MARIO_IDLE),
		bigMarioRun1: fromPixels(BIG_MARIO_RUN1),
		bigMarioRun2: fromPixels(BIG_MARIO_RUN2),
		bigMarioJump: fromPixels(BIG_MARIO_JUMP),
		bigMarioSkid: fromPixels(BIG_MARIO_IDLE),
		bigMarioDuck: fromPixels(BIG_MARIO_DUCK),

		goomba1: fromPixels(GOOMBA_1),
		goomba2: fromPixels(GOOMBA_2),
		goombaFlat: fromPixels(GOOMBA_FLAT),
		koopa1: fromPixels(KOOPA_1),
		koopa2: fromPixels(KOOPA_2),
		koopaShell: fromPixels(KOOPA_SHELL),

		mushroom: fromPixels(MUSHROOM_PIXELS),
		coinFrames: [
			createCoinFrame(10),
			createCoinFrame(6),
			createCoinFrame(2),
			createCoinFrame(6),
		],

		groundOver: createGroundTile("#c84c0c", "#fc9838", "#000000"),
		groundUnder: createGroundTile("#1c6098", "#68b8f8", "#000000"),
		brickOver: createBrickTile("#c84c0c", "#fc9838", "#000000"),
		brickUnder: createBrickTile("#2068a8", "#74c4fc", "#000000"),
		hardOver: createHardTile("#c84c0c", "#fcb888", "#000000"),
		hardUnder: createHardTile("#2068a8", "#88d0ff", "#000000"),
		questionFrames: [
			createQuestionTile("#fca044"),
			createQuestionTile("#fcb858"),
			createQuestionTile("#e08020"),
			createQuestionTile("#fcb858"),
		],
		usedBlock: createUsedBlock(),
		pipeTopL: createPipeTile(true, true),
		pipeTopR: createPipeTile(true, false),
		pipeBodyL: createPipeTile(false, true),
		pipeBodyR: createPipeTile(false, false),
	};
}
