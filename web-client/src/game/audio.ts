import { formatSfxCommand, type SfxName } from "../protocol/deviceProtocol";

export interface SoundDispatcherOptions {
	sendHardware: (payload: string) => void;
	isHardwareEnabled: () => boolean;
	isBrowserAudioEnabled: () => boolean;
	onSfxTriggered?: (label: string) => void;
}

/**
 * Dual-output retro SFX manager:
 * 1. Sends `S,<id>` over WebSocket to ESP32 -> STM32 speaker when enabled.
 * 2. Synthesizes NES-style square/triangle/noise audio in the browser when enabled.
 */
export class RetroAudio {
	private ctx: AudioContext | null = null;
	private opts: SoundDispatcherOptions;

	constructor(opts: SoundDispatcherOptions) {
		this.opts = opts;
	}

	public unlock(): void {
		if (!this.ctx) {
			const AudioCtx =
				window.AudioContext ||
				(window as unknown as { webkitAudioContext?: typeof AudioContext })
					.webkitAudioContext;
			if (AudioCtx) {
				this.ctx = new AudioCtx();
			}
		}
		if (this.ctx && this.ctx.state === "suspended") {
			void this.ctx.resume();
		}
	}

	public play(name: SfxName): void {
		const cmd = formatSfxCommand(name);
		this.opts.onSfxTriggered?.(`${name} (${cmd})`);

		if (this.opts.isHardwareEnabled()) {
			this.opts.sendHardware(cmd);
		}

		if (this.opts.isBrowserAudioEnabled()) {
			this.playBrowserSynth(name);
		}
	}

	private ensureCtx(): AudioContext | null {
		if (!this.ctx) {
			this.unlock();
		}
		if (this.ctx && this.ctx.state === "suspended") {
			void this.ctx.resume();
		}
		return this.ctx;
	}

	private tone(
		ctx: AudioContext,
		type: OscillatorType,
		freqStart: number,
		freqEnd: number,
		startTime: number,
		duration: number,
		volume = 0.12,
	): void {
		const osc = ctx.createOscillator();
		const gain = ctx.createGain();
		osc.type = type;
		osc.frequency.setValueAtTime(freqStart, startTime);
		if (freqEnd !== freqStart) {
			osc.frequency.exponentialRampToValueAtTime(
				Math.max(20, freqEnd),
				startTime + duration,
			);
		}
		gain.gain.setValueAtTime(volume, startTime);
		gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
		osc.connect(gain);
		gain.connect(ctx.destination);
		osc.start(startTime);
		osc.stop(startTime + duration + 0.01);
	}

	private noiseBurst(
		ctx: AudioContext,
		startTime: number,
		duration: number,
		volume = 0.14,
	): void {
		const sampleCount = Math.floor(ctx.sampleRate * duration);
		const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
		const data = buffer.getChannelData(0);
		for (let i = 0; i < sampleCount; i++) {
			data[i] = Math.random() * 2 - 1;
		}
		const src = ctx.createBufferSource();
		src.buffer = buffer;

		const filter = ctx.createBiquadFilter();
		filter.type = "bandpass";
		filter.frequency.setValueAtTime(900, startTime);

		const gain = ctx.createGain();
		gain.gain.setValueAtTime(volume, startTime);
		gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

		src.connect(filter);
		filter.connect(gain);
		gain.connect(ctx.destination);
		src.start(startTime);
	}

	private playBrowserSynth(name: SfxName): void {
		const ctx = this.ensureCtx();
		if (!ctx) return;
		const t = ctx.currentTime;

		switch (name) {
			case "JUMP":
				this.tone(ctx, "square", 190, 620, t, 0.16, 0.1);
				break;

			case "COIN":
				this.tone(ctx, "square", 987.77, 987.77, t, 0.075, 0.1); // B5
				this.tone(ctx, "square", 1318.51, 1318.51, t + 0.075, 0.24, 0.1); // E6
				break;

			case "STOMP":
				this.tone(ctx, "triangle", 480, 120, t, 0.1, 0.18);
				this.tone(ctx, "square", 260, 90, t + 0.03, 0.08, 0.08);
				break;

			case "POWERUP": {
				const notes = [392, 523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
				notes.forEach((n, idx) => {
					this.tone(ctx, "square", n, n, t + idx * 0.055, 0.06, 0.09);
				});
				break;
			}

			case "BUMP":
				this.tone(ctx, "triangle", 150, 55, t, 0.09, 0.2);
				break;

			case "BREAK":
				this.noiseBurst(ctx, t, 0.13, 0.16);
				this.tone(ctx, "square", 220, 70, t, 0.1, 0.08);
				break;

			case "DIE": {
				const notes = [493.88, 698.46, 698.46, 659.25, 587.33, 523.25, 329.63];
				notes.forEach((n, idx) => {
					const step = idx === 0 ? 0 : 0.16 + (idx - 1) * 0.11;
					this.tone(ctx, "square", n, n, t + step, 0.1, 0.11);
				});
				break;
			}

			case "WIN": {
				const notes = [
					523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51,
				];
				const times = [0, 0.1, 0.2, 0.3, 0.48, 0.58, 0.72];
				const durs = [0.09, 0.09, 0.09, 0.16, 0.09, 0.12, 0.42];
				notes.forEach((n, idx) => {
					const offset = times[idx] ?? 0;
					const dur = durs[idx] ?? 0.1;
					this.tone(ctx, "square", n, n, t + offset, dur, 0.11);
				});
				break;
			}
		}
	}
}
