import { useEffect, useSyncExternalStore } from "react";

const STORAGE_KEY = "sleepytime-key-sounds";
const CLICK_SECONDS = 0.03;
const SUSPEND_AFTER_MS = 1000;

let isOn: boolean | undefined;
let context: AudioContext | undefined;
let suspendTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function readIsOn() {
	if (isOn !== undefined) return isOn;
	try {
		isOn = localStorage.getItem(STORAGE_KEY) === "on";
	} catch {
		isOn = false;
	}
	return isOn;
}

/**
 * Plays one soft mechanical click, or nothing while key sounds are off.
 * The audio hardware is released right after, so it never idles awake.
 * @example playKeyClick();
 */
export function playKeyClick() {
	if (!readIsOn()) return;
	context ??= new AudioContext();
	void context.resume();

	const samples = Math.floor(context.sampleRate * CLICK_SECONDS);
	const buffer = context.createBuffer(1, samples, context.sampleRate);
	const channel = buffer.getChannelData(0);
	for (let i = 0; i < samples; i++) {
		channel[i] = (Math.random() * 2 - 1) * (1 - i / samples) ** 8;
	}

	const source = new AudioBufferSourceNode(context, { buffer });
	const body = new BiquadFilterNode(context, {
		type: "bandpass",
		frequency: 1800,
		Q: 0.8,
	});
	const volume = new GainNode(context, { gain: 0.25 });
	source.connect(body).connect(volume).connect(context.destination);
	source.start();

	clearTimeout(suspendTimer);
	suspendTimer = setTimeout(() => void context?.suspend(), SUSPEND_AFTER_MS);
}

/**
 * The key-sound switch, remembered on this device. Off by default.
 * @example const { keySounds, toggleKeySounds } = useKeySounds();
 */
export function useKeySounds() {
	const keySounds = useSyncExternalStore(subscribe, readIsOn, () => false);
	return { keySounds, toggleKeySounds };
}

/**
 * Makes every key cap and knob in the app click while mounted.
 * @example useKeyClicks();
 */
export function useKeyClicks() {
	useEffect(() => {
		function onClick(event: MouseEvent) {
			if (!(event.target instanceof Element)) return;
			if (event.target.closest(".deck-key, [data-key-click]")) playKeyClick();
		}

		window.addEventListener("click", onClick, true);
		return () => window.removeEventListener("click", onClick, true);
	}, []);
}

function toggleKeySounds() {
	isOn = !readIsOn();
	try {
		localStorage.setItem(STORAGE_KEY, isOn ? "on" : "off");
	} catch {}
	for (const listener of listeners) listener();
	playKeyClick();
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}
