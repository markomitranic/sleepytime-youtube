"use client";

import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useState,
} from "react";

export type YTPlayer = {
	getOptions: () => string[];
	getOption: (module: string, option: string) => unknown;
	setOption: (module: string, option: string, value: object) => void;
	loadModule: (module: string) => void;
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
	currentTime: number;
	duration: number;
	playerInstance: YTPlayer | null;
};

type PlayerActions = {
	updateProgress: (time: number, duration: number, videoId?: string) => void;
	setPlayerInstance: (instance: YTPlayer | null) => void;
	setIsPlaying: (playing: boolean) => void;
	getSavedProgress: (videoId: string) => number | null;
	clearSavedProgress: (videoId: string) => void;
	toggleCaptions: () => void;
};

const PROGRESS_STORAGE_KEY = "sleepytime-video-progress";
const CAPTIONS_STORAGE_KEY = "sleepytime-captions";

const PlayerContext = createContext<(PlayerState & PlayerActions) | null>(null);

type CaptionTrack = { languageCode?: string; kind?: string };

/**
 * Forces the iframe's captions to match our switch. YouTube re-enables them
 * per video from its own sticky preference, so this runs on every module
 * change and play. Loading the module alone shows nothing once that sticky
 * preference is gone, so "on" also picks a track. Only acts on a mismatch,
 * so it can't feed its own events. Uses the undocumented module API;
 * failures leave YouTube's default.
 */
export function syncCaptions(player: YTPlayer | null, on: boolean) {
	if (!player) return;
	try {
		const loaded = player.getOptions().includes("captions");
		if (!on) {
			if (loaded) player.unloadModule("captions");
			return;
		}
		if (!loaded) player.loadModule("captions");

		const current = player.getOption("captions", "track") as CaptionTrack;
		if (current?.languageCode) return;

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
	const [currentTime, setCurrentTime] = useState(0);
	const [duration, setDuration] = useState(0);
	const [playerInstance, setPlayerInstance] = useState<YTPlayer | null>(null);

	const updateProgress = useCallback(
		(time: number, dur: number, videoId?: string) => {
			setCurrentTime(time);
			setDuration(dur);

			if (videoId && dur > 0) {
				try {
					const progress = JSON.parse(
						localStorage.getItem(PROGRESS_STORAGE_KEY) || "{}",
					);
					progress[videoId] = {
						currentTime: time,
						duration: dur,
						timestamp: Date.now(),
					};
					localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
				} catch {}
			}
		},
		[],
	);

	const getSavedProgress = useCallback((videoId: string): number | null => {
		try {
			const progress = JSON.parse(
				localStorage.getItem(PROGRESS_STORAGE_KEY) || "{}",
			);
			const saved = progress[videoId];
			if (!saved?.currentTime || !saved?.duration) return null;
			if (saved.duration - saved.currentTime < 10) return null;
			const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
			if (saved.timestamp && saved.timestamp < thirtyDaysAgo) return null;
			return saved.currentTime;
		} catch {
			return null;
		}
	}, []);

	const clearSavedProgress = useCallback((videoId: string) => {
		try {
			const progress = JSON.parse(
				localStorage.getItem(PROGRESS_STORAGE_KEY) || "{}",
			);
			delete progress[videoId];
			localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
		} catch {}
	}, []);

	useEffect(() => {
		try {
			setCaptions(localStorage.getItem(CAPTIONS_STORAGE_KEY) === "on");
		} catch {}
	}, []);

	function toggleCaptions() {
		const next = !captions;
		setCaptions(next);
		syncCaptions(playerInstance, next);
		try {
			localStorage.setItem(CAPTIONS_STORAGE_KEY, next ? "on" : "off");
		} catch {}
	}

	return (
		<PlayerContext.Provider
			value={{
				isPlaying,
				captions,
				currentTime,
				duration,
				playerInstance,
				updateProgress,
				setPlayerInstance,
				setIsPlaying,
				getSavedProgress,
				clearSavedProgress,
				toggleCaptions,
			}}
		>
			{children}
		</PlayerContext.Provider>
	);
}

export function usePlayer() {
	const context = useContext(PlayerContext);
	if (!context) {
		throw new Error("usePlayer must be used within a PlayerProvider");
	}
	return context;
}
