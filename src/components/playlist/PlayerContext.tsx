"use client";

import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from "react";

export type YTPlayer = {
	getOption: (module: string, option: string) => unknown;
	setOption: (module: string, option: string, value: object) => void;
	unloadModule: (module: string) => void;
	destroy: () => void;
	playVideo: () => void;
	pauseVideo: () => void;
	getCurrentTime: () => number;
	getDuration: () => number;
	seekTo: (seconds: number, allowSeekAhead: boolean) => void;
	getPlayerState: () => number;
	loadVideoById: (args: { videoId: string; startSeconds?: number }) => void;
	cueVideoById: (args: { videoId: string; startSeconds?: number }) => void;
};

type PlayerState = {
	isPlaying: boolean;
	captions: boolean;
	playerInstance: YTPlayer | null;
};

type PlayerActions = {
	updateProgress: (time: number, duration: number) => void;
	setPlayerInstance: (instance: YTPlayer | null) => void;
	setIsPlaying: (playing: boolean) => void;
	toggleCaptions: () => void;
};

const CAPTIONS_STORAGE_KEY = "sleepytime-captions";

const PlayerContext = createContext<(PlayerState & PlayerActions) | null>(null);

type PlaybackProgress = { currentTime: number; duration: number };

const PlaybackProgressContext = createContext<PlaybackProgress | null>(null);

type CaptionTrack = { languageCode?: string; kind?: string };

/**
 * Forces the iframe's captions to match our switch. YouTube re-enables them
 * per video from its own sticky preference, so this runs on every module
 * change and play. The module getters report stale state after an unload,
 * so this never reads them back: "off" unloads, "on" sets a track, which
 * loads the module and shows it. Neither fires the events that call this.
 * Uses the undocumented module API; failures leave YouTube's default.
 */
export function syncCaptions(player: YTPlayer | null, on: boolean) {
	if (!player) return;
	try {
		if (!on) return player.unloadModule("captions");

		const track = pickCaptionTrack(
			player.getOption("captions", "tracklist") as CaptionTrack[] | undefined,
		);
		if (!track) return;
		player.setOption("captions", "track", { languageCode: track.languageCode });
	} catch {}
}

function pickCaptionTrack(tracks: CaptionTrack[] = []) {
	const language = navigator.language.slice(0, 2);
	const written = tracks.filter((track) => track.kind !== "asr");

	return (
		written.find((track) => track.languageCode?.startsWith(language)) ??
		written[0] ??
		tracks[0]
	);
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
	const [isPlaying, setIsPlaying] = useState(false);
	const [captions, setCaptions] = useState(false);
	const [progress, setProgress] = useState<PlaybackProgress>({
		currentTime: 0,
		duration: 0,
	});
	const [playerInstance, setPlayerInstance] = useState<YTPlayer | null>(null);

	const updateProgress = useCallback((time: number, duration: number) => {
		const currentTime = Math.floor(time);
		setProgress((prev) => {
			const isSame =
				prev.currentTime === currentTime && prev.duration === duration;
			return isSame ? prev : { currentTime, duration };
		});
	}, []);

	useEffect(() => {
		try {
			setCaptions(localStorage.getItem(CAPTIONS_STORAGE_KEY) === "on");
		} catch {}
	}, []);

	const toggleCaptions = useCallback(() => {
		const next = !captions;
		setCaptions(next);
		syncCaptions(playerInstance, next);
		try {
			localStorage.setItem(CAPTIONS_STORAGE_KEY, next ? "on" : "off");
		} catch {}
	}, [captions, playerInstance]);

	const player = useMemo(
		() => ({
			isPlaying,
			captions,
			playerInstance,
			updateProgress,
			setPlayerInstance,
			setIsPlaying,
			toggleCaptions,
		}),
		[isPlaying, captions, playerInstance, updateProgress, toggleCaptions],
	);

	return (
		<PlayerContext.Provider value={player}>
			<PlaybackProgressContext.Provider value={progress}>
				{children}
			</PlaybackProgressContext.Provider>
		</PlayerContext.Provider>
	);
}

/**
 * Playback position in whole seconds. Re-renders the caller every second while
 * playing, so read it only in the small components that show it.
 * @example const { currentTime, duration } = usePlaybackProgress();
 */
export function usePlaybackProgress() {
	const progress = useContext(PlaybackProgressContext);
	if (!progress) {
		throw new Error("usePlaybackProgress must be used within a PlayerProvider");
	}
	return progress;
}

export function usePlayer() {
	const context = useContext(PlayerContext);
	if (!context) {
		throw new Error("usePlayer must be used within a PlayerProvider");
	}
	return context;
}
