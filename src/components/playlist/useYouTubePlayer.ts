"use client";

import { useCallback, useEffect, useRef } from "react";
import { preinit } from "react-dom";
import {
	syncCaptions,
	type YTPlayer,
} from "~/components/playlist/PlayerContext";
import {
	clearSavedProgress,
	flushProgress,
	getSavedProgress,
	saveProgress,
} from "~/lib/videoProgress";

type YTPlayerEvent = {
	target: YTPlayer;
	data?: number;
};

type YTAPI = {
	Player: new (element: HTMLElement, config: object) => YTPlayer;
	PlayerState: {
		ENDED: number;
		PLAYING: number;
		PAUSED: number;
	};
};

declare global {
	interface Window {
		YT: YTAPI;
		onYouTubeIframeAPIReady: () => void;
	}
}

const ENDING_SOON_SECONDS = 20;

export function useYouTubePlayer({
	currentVideoId,
	sleepTimerIsActive,
	onEndingChange,
	onVideoEnded,
	onAutoAdvance,
	player,
}: {
	currentVideoId: string | undefined;
	sleepTimerIsActive: boolean;
	/** Entering or leaving the last 20 seconds, unless the sleep timer is armed */
	onEndingChange: (isEnding: boolean) => void;
	onVideoEnded: () => void;
	onAutoAdvance: () => void;
	player: {
		setPlayerInstance: (instance: YTPlayer | null) => void;
		setIsPlaying: (playing: boolean) => void;
		updateProgress: (time: number, duration: number) => void;
		playerInstance: YTPlayer | null;
		captions: boolean;
	};
}) {
	preinit("https://www.youtube.com/iframe_api", { as: "script" });

	const playerRef = useRef<HTMLDivElement>(null);
	const playerInstanceRef = useRef<YTPlayer | null>(null);
	const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);
	const currentVideoIdRef = useRef<string | undefined>(undefined);
	const sleepTimerIsActiveRef = useRef(false);
	const autoAdvanceRef = useRef(onAutoAdvance);
	const endingChangeRef = useRef(onEndingChange);
	const videoEndedRef = useRef(onVideoEnded);
	const playerFnsRef = useRef(player);
	const cueNextRef = useRef(false);

	sleepTimerIsActiveRef.current = sleepTimerIsActive;
	autoAdvanceRef.current = onAutoAdvance;
	endingChangeRef.current = onEndingChange;
	videoEndedRef.current = onVideoEnded;
	playerFnsRef.current = player;

	// Create player once, reuse via loadVideoById for subsequent videos
	useEffect(() => {
		if (!currentVideoId) {
			playerInstanceRef.current?.pauseVideo?.();
			return;
		}

		const p = playerFnsRef.current;
		currentVideoIdRef.current = currentVideoId;
		const autoplay = !cueNextRef.current;
		cueNextRef.current = false;

		// Reuse existing player for video changes (preserves autoplay privileges)
		const existing = playerInstanceRef.current;
		if (existing?.loadVideoById) {
			const savedStart = getSavedProgress(currentVideoId);
			const video = {
				videoId: currentVideoId,
				startSeconds: savedStart && savedStart > 0 ? Math.floor(savedStart) : 0,
			};
			if (autoplay) existing.loadVideoById(video);
			else existing.cueVideoById(video);
			p.setIsPlaying(autoplay);
			return;
		}

		const initPlayer = () => {
			if (!window.YT?.Player || !playerRef.current) return;

			if (playerInstanceRef.current?.destroy) {
				try {
					playerInstanceRef.current.destroy();
				} catch {}
			}

			const savedStart = getSavedProgress(currentVideoId);

			playerInstanceRef.current = new window.YT.Player(playerRef.current, {
				videoId: currentVideoId,
				playerVars: {
					autoplay: autoplay ? 1 : 0,
					enablejsapi: 1,
					playsinline: 1,
					rel: 0,
					modestbranding: 1,
					controls: 1,
					fs: 1,
					iv_load_policy: 3,
					origin: window.location.origin,
					...(savedStart && savedStart > 0
						? { start: Math.floor(savedStart) }
						: {}),
				},
				events: {
					onReady: (event: YTPlayerEvent) => {
						playerFnsRef.current.setPlayerInstance(event.target);
						try {
							const dur = event.target.getDuration?.();
							if (dur) playerFnsRef.current.updateProgress(0, dur);
						} catch {}

						if (!autoplay) return;
						try {
							event.target.playVideo();
						} catch {}
					},
					onApiChange: (event: YTPlayerEvent) => {
						syncCaptions(event.target, playerFnsRef.current.captions);
					},
					onStateChange: (event: YTPlayerEvent) => {
						try {
							if (event?.data === window?.YT?.PlayerState?.ENDED) {
								const endedId = currentVideoIdRef.current;
								if (!endedId) return;
								clearSavedProgress(endedId);
								if (sleepTimerIsActiveRef.current) {
									autoAdvanceRef.current();
								} else {
									playerFnsRef.current.setIsPlaying(false);
									videoEndedRef.current();
								}
							} else if (event?.data === window?.YT?.PlayerState?.PLAYING) {
								playerFnsRef.current.setIsPlaying(true);
								syncCaptions(event.target, playerFnsRef.current.captions);
							} else if (event?.data === window?.YT?.PlayerState?.PAUSED) {
								playerFnsRef.current.setIsPlaying(false);
								flushProgress();
							}
						} catch {}
					},
				},
			});
		};

		if (window.YT?.Player) initPlayer();
		else window.onYouTubeIframeAPIReady = initPlayer;
	}, [currentVideoId]);

	// Destroy player only on unmount
	useEffect(() => {
		return () => {
			if (playerInstanceRef.current?.destroy) {
				try {
					playerInstanceRef.current.destroy();
				} catch {}
				playerInstanceRef.current = null;
			}
			if (progressIntervalRef.current) {
				clearInterval(progressIntervalRef.current);
				progressIntervalRef.current = null;
			}
		};
	}, []);

	// Progress tracking for mini player
	useEffect(() => {
		if (!player.playerInstance || !currentVideoId) return;
		if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);

		let wasEnding = false;
		progressIntervalRef.current = setInterval(() => {
			if (!player.playerInstance) return;
			try {
				const t = player.playerInstance.getCurrentTime();
				const d = player.playerInstance.getDuration();
				if (typeof t === "number" && typeof d === "number" && d > 0) {
					player.updateProgress(t, d);
					saveProgress(currentVideoId, t, d);

					const isEnding =
						t > 0 &&
						d - t <= ENDING_SOON_SECONDS &&
						!sleepTimerIsActiveRef.current;
					if (isEnding !== wasEnding) {
						wasEnding = isEnding;
						endingChangeRef.current(isEnding);
					}
				}
			} catch {}
		}, 500);
		document.addEventListener("visibilitychange", flushProgress);

		return () => {
			document.removeEventListener("visibilitychange", flushProgress);
			flushProgress();
			if (progressIntervalRef.current) {
				clearInterval(progressIntervalRef.current);
				progressIntervalRef.current = null;
			}
		};
	}, [currentVideoId, player.playerInstance, player.updateProgress]);

	/** Makes the next video change load paused instead of autoplaying. */
	const cueNext = useCallback(() => {
		cueNextRef.current = true;
	}, []);

	return { playerRef, playerInstanceRef, cueNext };
}
