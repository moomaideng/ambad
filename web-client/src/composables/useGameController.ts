import { onMounted, onUnmounted, ref } from "vue";
import {
	parseDeviceMessage,
	type JoystickPacket,
} from "../protocol/deviceProtocol";
import type { InputSnapshot } from "../game/types";
import { useDeviceSocket } from "./useDeviceSocket";

const JOYSTICK_TIMEOUT_MS = 500;
const JOYSTICK_DEADZONE = 12;

export interface GameControllerOptions {
	onLightSensor?: (value: number) => void;
}

/**
 * Merges live STM32 -> ESP32 -> WebSocket joystick input with local keyboard controls.
 * Hardware mapping:
 * - Joystick X: move left/right
 * - Joystick Y > 55: jump (Y < -60: duck when Big Mario)
 * - btn / btn2 (joystick click or external STM32 button): sprint (and start/retry)
 */
export function useGameController(options: GameControllerOptions = {}) {
	const hardwareSfxEnabled = ref(true);
	const browserAudioEnabled = ref(true);

	const joyX = ref(0);
	const joyY = ref(0);
	const joyBtn = ref<0 | 1>(0);
	const packetHz = ref(0);
	const deviceActive = ref(false);

	let lastPacketAt = 0;
	let packetsInWindow = 0;
	let hzInterval: number | null = null;

	const keys = new Set<string>();

	const socket = useDeviceSocket("web", {
		onMessage(raw) {
			const parsed = parseDeviceMessage(raw);
			if (!parsed) return;

			if (parsed.type === "joystick") {
				applyJoystickPacket(parsed);
			} else if (parsed.type === "light") {
				options.onLightSensor?.(parsed.value);
			}
		},
	});

	function applyJoystickPacket(pkt: JoystickPacket): void {
		joyX.value = pkt.jx;
		joyY.value = pkt.jy;
		joyBtn.value = pkt.btn === 1 || pkt.btn2 === 1 ? 1 : 0;
		lastPacketAt = performance.now();
		deviceActive.value = true;
		packetsInWindow += 1;
	}

	function onKeyDown(e: KeyboardEvent): void {
		// Ignore keyboard shortcuts while typing in form inputs (e.g. player name).
		const target = e.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === "INPUT" ||
				target.tagName === "TEXTAREA" ||
				target.tagName === "SELECT" ||
				target.isContentEditable)
		) {
			return;
		}

		if (
			["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(
				e.code,
			)
		) {
			e.preventDefault();
		}
		keys.add(e.code);
	}

	function onKeyUp(e: KeyboardEvent): void {
		keys.delete(e.code);
	}

	function onWindowBlur(): void {
		keys.clear();
	}

	onMounted(() => {
		window.addEventListener("keydown", onKeyDown);
		window.addEventListener("keyup", onKeyUp);
		window.addEventListener("blur", onWindowBlur);
		hzInterval = window.setInterval(() => {
			packetHz.value = packetsInWindow * 2;
			packetsInWindow = 0;
			if (performance.now() - lastPacketAt > JOYSTICK_TIMEOUT_MS) {
				deviceActive.value = false;
				joyX.value = 0;
				joyY.value = 0;
				joyBtn.value = 0;
			}
		}, 500);
	});

	onUnmounted(() => {
		window.removeEventListener("keydown", onKeyDown);
		window.removeEventListener("keyup", onKeyUp);
		window.removeEventListener("blur", onWindowBlur);
		if (hzInterval !== null) {
			clearInterval(hzInterval);
		}
	});

	function getInputSnapshot(): InputSnapshot {
		// Keyboard state
		const kbLeft = keys.has("ArrowLeft") || keys.has("KeyA");
		const kbRight = keys.has("ArrowRight") || keys.has("KeyD");
		const kbMoveX = (kbRight ? 1 : 0) - (kbLeft ? 1 : 0);
		const kbJump =
			keys.has("Space") ||
			keys.has("ArrowUp") ||
			keys.has("KeyW") ||
			keys.has("KeyZ");
		const kbRun =
			keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("KeyX");
		const kbDuck = keys.has("ArrowDown") || keys.has("KeyS");
		const kbStart = keys.has("Enter");

		// Watchdog check on joystick staleness
		const isFresh =
			lastPacketAt > 0 &&
			performance.now() - lastPacketAt <= JOYSTICK_TIMEOUT_MS;
		const hwX =
			isFresh && Math.abs(joyX.value) >= JOYSTICK_DEADZONE
				? joyX.value / 100
				: 0;
		const hwJump = isFresh && joyY.value > 55;
		const hwDuck = isFresh && joyY.value < -60;
		const hwRun = isFresh && joyBtn.value === 1;
		const hwActive = hwX !== 0 || hwJump || hwDuck || hwRun;

		const kbActive = kbMoveX !== 0 || kbJump || kbDuck || kbRun || kbStart;

		return {
			moveX: kbMoveX !== 0 ? kbMoveX : hwX,
			jumpHeld: kbJump || hwJump,
			runHeld: kbRun || hwRun,
			duckHeld: kbDuck || hwDuck,
			startPressed: kbStart || (isFresh && (joyBtn.value === 1 || hwJump)),
			source: hwActive ? "joystick" : kbActive ? "keyboard" : "idle",
		};
	}

	function sendHardwareCommand(payload: string): void {
		if (socket.status.value === "OPEN") {
			socket.send(payload);
		}
	}

	return {
		socketStatus: socket.status,
		lastRawMessage: socket.lastMessage,
		reconnect: socket.connect,
		joyX,
		joyY,
		joyBtn,
		packetHz,
		deviceActive,
		hardwareSfxEnabled,
		browserAudioEnabled,
		getInputSnapshot,
		sendHardwareCommand,
	};
}
