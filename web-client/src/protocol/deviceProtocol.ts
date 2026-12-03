export const SFX = {
	JUMP: 1,
	COIN: 2,
	STOMP: 3,
	POWERUP: 4,
	BUMP: 5,
	BREAK: 6,
	DIE: 7,
	WIN: 8,
} as const;

export type SfxName = keyof typeof SFX;
export type SfxId = (typeof SFX)[SfxName];

export const SFX_LABEL_BY_ID: Record<SfxId, SfxName> = {
	1: "JUMP",
	2: "COIN",
	3: "STOMP",
	4: "POWERUP",
	5: "BUMP",
	6: "BREAK",
	7: "DIE",
	8: "WIN",
};

export interface JoystickPacket {
	type: "joystick";
	jx: number; // -100..100
	jy: number; // -100..100
	btn: 0 | 1; // joystick SW or external button
	btn2: 0 | 1; // optional 2nd button
}

export interface LightPacket {
	type: "light";
	value: number; // 0..100 (or raw ADC)
}

export type DevicePacket = JoystickPacket | LightPacket;

function clamp(v: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, v));
}

/**
 * Parses a line sent from STM32 -> ESP32 -> WebSocket.
 * Current STM32 format: `J,<jx>,<jy>,<btn>` (e.g. `J,-80,0,1`)
 * Optional future format: `L,<value>` for ambient light sensor.
 */
export function parseDeviceMessage(raw: string): DevicePacket | null {
	const trimmed = raw.trim();
	if (!trimmed) return null;

	const parts = trimmed.split(",");
	const tag = parts[0]?.toUpperCase();

	if (tag === "J" && parts.length >= 4) {
		const jx = Number(parts[1]);
		const jy = Number(parts[2]);
		const btnNum = Number(parts[3]);
		const btn2Num = parts.length >= 5 ? Number(parts[4]) : 0;
		if (
			Number.isNaN(jx) ||
			Number.isNaN(jy) ||
			Number.isNaN(btnNum) ||
			Number.isNaN(btn2Num)
		) {
			return null;
		}
		return {
			type: "joystick",
			jx: clamp(Math.round(jx), -100, 100),
			jy: clamp(Math.round(jy), -100, 100),
			btn: btnNum ? 1 : 0,
			btn2: btn2Num ? 1 : 0,
		};
	}

	if (tag === "L" && parts.length >= 2) {
		const value = Number(parts[1]);
		if (Number.isNaN(value)) return null;
		return {
			type: "light",
			value,
		};
	}

	return null;
}

/**
 * Formats an outgoing sound command for ESP32 -> STM32 (`S,<id>`).
 */
export function formatSfxCommand(name: SfxName): string {
	return `S,${SFX[name]}`;
}

/**
 * Parses an incoming `S,<id>` sound command (useful in `/debug` device monitor).
 */
export function parseSfxCommand(raw: string): { id: number; name: string } | null {
	const parts = raw.trim().split(",");
	if (parts[0]?.toUpperCase() !== "S" || parts.length < 2) return null;
	const id = Number(parts[1]);
	if (Number.isNaN(id)) return null;
	const name = (SFX_LABEL_BY_ID as Record<number, string>)[id] ?? `SFX_${id}`;
	return { id, name };
}

/**
 * Formats a simulated STM32 joystick packet for `/debug`.
 */
export function formatJoystickPacket(jx: number, jy: number, btn: 0 | 1): string {
	return `J,${clamp(Math.round(jx), -100, 100)},${clamp(Math.round(jy), -100, 100)},${btn}`;
}
