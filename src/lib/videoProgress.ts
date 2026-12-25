const STORAGE_KEY = "sleepytime-video-progress";
const SAVE_INTERVAL_MS = 5000;
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const NEARLY_DONE_SECONDS = 10;

type SavedProgress = {
	currentTime: number;
	duration: number;
	timestamp: number;
};

let pending: { videoId: string; progress: SavedProgress } | null = null;
let lastFlushedAt = 0;
let parsedFrom = "{}";
let parsed: Record<string, SavedProgress> = {};

function readAll() {
	const raw = localStorage.getItem(STORAGE_KEY) ?? "{}";
	if (raw === parsedFrom) return parsed;

	parsed = JSON.parse(raw);
	parsedFrom = raw;
	return parsed;
}

/**
 * Remembers where a video is at, writing to disk at most every 5 seconds.
 * Call `flushProgress` when playback or the page is about to stop.
 * @example saveProgress("abc123", 83, 600);
 */
export function saveProgress(
	videoId: string,
	currentTime: number,
	duration: number,
) {
	pending = {
		videoId,
		progress: { currentTime, duration, timestamp: Date.now() },
	};
	if (Date.now() - lastFlushedAt >= SAVE_INTERVAL_MS) flushProgress();
}

/**
 * Writes the last remembered position to disk right away.
 * @example document.addEventListener("visibilitychange", flushProgress);
 */
export function flushProgress() {
	if (!pending) return;
	const { videoId, progress } = pending;
	pending = null;
	lastFlushedAt = Date.now();
	try {
		const all = { ...readAll(), [videoId]: progress };
		localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
	} catch {}
}

/**
 * Seconds to resume a video from, or null when it is new, stale or finished.
 * @example getSavedProgress("abc123"); // 83
 */
export function getSavedProgress(videoId: string): number | null {
	try {
		const saved =
			pending?.videoId === videoId ? pending.progress : readAll()[videoId];
		if (!saved?.currentTime || !saved?.duration) return null;
		if (saved.duration - saved.currentTime < NEARLY_DONE_SECONDS) return null;
		if (saved.timestamp && Date.now() - saved.timestamp > MAX_AGE_MS)
			return null;
		return saved.currentTime;
	} catch {
		return null;
	}
}

/**
 * Forgets a video's position, so it starts over next time.
 * @example clearSavedProgress("abc123");
 */
export function clearSavedProgress(videoId: string) {
	if (pending?.videoId === videoId) pending = null;
	try {
		const { [videoId]: _, ...rest } = readAll();
		localStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
	} catch {}
}
