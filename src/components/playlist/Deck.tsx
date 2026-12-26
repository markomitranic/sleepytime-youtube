"use client";

import { ListVideo, LogIn, Moon, SkipForward, ThumbsUp } from "lucide-react";
import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import { useAuth } from "~/components/auth/AuthContext";
import { LcdLines } from "~/components/playlist/LcdLines";
import {
	usePlaybackProgress,
	usePlayer,
} from "~/components/playlist/PlayerContext";
import { usePlaylist } from "~/components/playlist/PlaylistContext";
import { useSleepyFadeout } from "~/components/SleepyFadeoutContext";
import { DeckKey } from "~/components/ui/DeckKey";
import { EjectIcon } from "~/components/ui/EjectIcon";
import { KnobFace } from "~/components/ui/KnobFace";
import { SegmentBar, SevenSegmentTime } from "~/components/ui/SegmentDisplay";
import { notify } from "~/lib/deckNotice";
import { useRateVideo, useVideoRating } from "~/lib/queries";
import type { SleepTimer } from "~/lib/useSleepTimer";
import { cn } from "~/lib/utils";

const WIND_DOWN_MINUTES = 5;

/** A question on the LCD, answered with two wide keys. */
export type DeckPrompt = {
	message: string;
	detail: string;
	accept: PromptAnswer;
	decline: PromptAnswer;
};

type PromptAnswer = {
	label: string;
	icon: React.ReactNode;
	onPress: () => void;
};

/**
 * The deck: one hi-fi faceplate below the video holding everything.
 *
 * The LCD on the left does all the talking: title, channel, notices, playback
 * time and the lit words on the glass. The right side is hardware: a 2x2 key
 * grid and the knurled knob that opens the queue. A `prompt` puts its question
 * on the LCD and swaps the grid for its two answers. Owns the spacebar
 * shortcut and the sleepy fade: idle, the hardware dims to 30% and the LCD to
 * 50%, and both sink further through the sleep timer's last minutes.
 * @example <Deck currentVideoId={id} isPlaying onPlayPause={fn} onNext={fn} onOpenQueue={fn} onOpenPlaylists={fn} onOpenAccount={fn} onOpenSleep={fn} onLock={fn} />
 */
export function Deck({
	currentVideoId,
	isPlaying,
	prompt,
	onPlayPause,
	onNext,
	onOpenQueue,
	onOpenPlaylists,
	onOpenAccount,
	onOpenSleep,
	onLock,
	playlistsOpen,
}: {
	currentVideoId: string | undefined;
	isPlaying: boolean;
	prompt: DeckPrompt | null;
	onPlayPause: () => void;
	onNext: () => void;
	onOpenQueue: () => void;
	onOpenPlaylists: () => void;
	onOpenAccount: () => void;
	onOpenSleep: () => void;
	onLock: () => void;
	playlistsOpen: boolean;
}) {
	const { isFadedOut } = useSleepyFadeout();
	const playlist = usePlaylist();
	const warmth = windDownWarmth(playlist.sleepTimer);
	const hardwareStyle = isFadedOut ? { opacity: 0.3 * warmth } : undefined;
	const lcdStyle = isFadedOut ? { opacity: 0.5 * warmth } : undefined;

	// Spacebar for play/pause (lives with the deck)
	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.code !== "Space" && e.key !== " ") return;
			const target = e.target as HTMLElement;
			if (
				target.tagName === "INPUT" ||
				target.tagName === "TEXTAREA" ||
				target.isContentEditable ||
				// Space must still activate whatever control is focused
				target.closest("button, a, [role='button']")
			)
				return;
			e.preventDefault();
			onPlayPause();
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [onPlayPause]);

	return (
		<div className="shrink-0 px-2.5 pt-3 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
			<div className="relative flex flex-wrap items-stretch gap-3 p-3.5 md:gap-4">
				<div
					className="deck-chassis absolute inset-0 transition-opacity duration-1000"
					style={hardwareStyle}
				/>
				<div
					className="deck-lcd flex min-w-0 flex-1 flex-col justify-between gap-2 px-3.5 py-2.5 transition-opacity duration-1000 max-md:basis-full"
					style={lcdStyle}
				>
					<LcdLines
						title={prompt?.message ?? lcdTitle(playlist)}
						detail={
							prompt?.detail ?? playlist.currentVideoMeta?.channelTitle ?? ""
						}
					>
						{!prompt && (
							<GlassIndicators onOpenAccount={onOpenAccount} onLock={onLock} />
						)}
					</LcdLines>
					<TimeReadout />
				</div>

				<div
					className="relative flex shrink-0 items-center gap-3 transition-opacity duration-1000 md:gap-4 max-md:flex-1 max-md:justify-between"
					style={hardwareStyle}
				>
					<div className="grid min-w-58 grid-cols-2 gap-2 max-md:flex-1">
						{prompt ? (
							<PromptKeys prompt={prompt} />
						) : (
							<>
								<DeckKey
									label="Playlists"
									ariaLabel="Open playlists"
									onClick={onOpenPlaylists}
									active={playlistsOpen}
									icon={<EjectIcon />}
								/>
								<LikeKey videoId={currentVideoId ?? null} />
								<DeckKey
									label="Sleep"
									ariaLabel={
										playlist.sleepTimer.isActive
											? "Sleep timer armed. Tap to change."
											: "Set sleep timer"
									}
									onClick={onOpenSleep}
									active={playlist.sleepTimer.isActive}
									icon={
										<Moon
											className={cn(
												playlist.sleepTimer.isActive && "fill-current",
											)}
										/>
									}
								/>
								<DeckKey
									label="Next"
									ariaLabel="Next video"
									onClick={onNext}
									disabled={!currentVideoId}
									icon={<SkipForward />}
								/>
							</>
						)}
					</div>
					<button
						type="button"
						onClick={onOpenQueue}
						aria-label="Open queue"
						data-key-click
						className="relative grid size-20 shrink-0 place-items-center rounded-full transition-transform duration-100 active:scale-95"
					>
						<KnobFace lit={isPlaying} />
						<ListVideo className="relative size-7 text-[#2a1f18] drop-shadow-[0_1px_0_rgba(255,255,255,0.2)]" />
					</button>
				</div>
			</div>
		</div>
	);
}

function lcdTitle(playlist: ReturnType<typeof usePlaylist>) {
	if (playlist.currentVideoMeta?.title) return playlist.currentVideoMeta.title;
	if (playlist.isLoading) return "Loading";
	return playlist.playlistId ? "" : "No tape in";
}

/** 1 at normal light, sinking a step a minute until the sleep timer is out. */
function windDownWarmth({ isActive, expired, minutesLeft }: SleepTimer) {
	if (expired) return 1 / (WIND_DOWN_MINUTES + 1);
	if (!isActive || minutesLeft === undefined) return 1;
	return Math.min(1, minutesLeft / (WIND_DOWN_MINUTES + 1));
}

/** The answers. Accept sits on top, so a double tap on Next can't trigger it. */
function PromptKeys({ prompt }: { prompt: DeckPrompt }) {
	return (
		<>
			<DeckKey
				label={prompt.accept.label}
				onClick={prompt.accept.onPress}
				active
				icon={prompt.accept.icon}
				className="col-span-2"
			/>
			<DeckKey
				label={prompt.decline.label}
				onClick={prompt.decline.onPress}
				icon={prompt.decline.icon}
				className="col-span-2"
			/>
		</>
	);
}

/**
 * Elapsed / progress / remaining row. The segment bar doubles as a scrubber,
 * since the curtain covers YouTube's own: drag previews the target on the
 * cells and both readouts, release seeks. Arrow keys nudge ±15s.
 */
function TimeReadout() {
	const player = usePlayer();
	const { currentTime, duration } = usePlaybackProgress();
	const [scrubTime, setScrubTime] = useState<number | null>(null);

	const time = scrubTime ?? currentTime;
	const progress = duration > 0 ? time / duration : 0;
	const remaining = Math.max(0, duration - time);

	function timeAt(e: React.PointerEvent<HTMLDivElement>) {
		const rect = e.currentTarget.getBoundingClientRect();
		const ratio = (e.clientX - rect.left) / rect.width;
		return Math.min(1, Math.max(0, ratio)) * duration;
	}

	function seekTo(seconds: number) {
		const target = Math.min(duration, Math.max(0, seconds));
		player.playerInstance?.seekTo(target, true);
		player.updateProgress(target, duration);
	}

	function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
		if (duration <= 0) return;
		e.currentTarget.setPointerCapture(e.pointerId);
		setScrubTime(timeAt(e));
	}

	function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
		if (scrubTime === null) return;
		setScrubTime(timeAt(e));
	}

	function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
		if (scrubTime === null) return;
		seekTo(timeAt(e));
		setScrubTime(null);
	}

	function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
		if (e.key === "ArrowLeft") seekTo(currentTime - 15);
		if (e.key === "ArrowRight") seekTo(currentTime + 15);
	}

	return (
		<div className="flex items-center gap-3.5">
			<SevenSegmentTime seconds={time} />
			<div
				role="slider"
				tabIndex={0}
				aria-label="Seek"
				aria-valuemin={0}
				aria-valuemax={Math.round(duration)}
				aria-valuenow={Math.round(time)}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={() => setScrubTime(null)}
				onKeyDown={handleKeyDown}
				className="-my-3 flex min-w-15 flex-1 cursor-pointer touch-none items-center rounded-sm py-3 outline-none focus-visible:ring-1 focus-visible:ring-(--phosphor)"
			>
				<SegmentBar
					progress={progress}
					highlightHead={scrubTime !== null}
					className="w-full"
				/>
			</div>
			{duration > 0 && (
				<SevenSegmentTime
					seconds={remaining}
					negative
					className="max-md:hidden"
				/>
			)}
		</div>
	);
}

/**
 * Words printed on the LCD glass, lit amber when live. Captions, Lock and
 * Account are oversized tap targets. The sleep countdown is a readout only,
 * there while the timer is armed; the Sleep key controls it.
 */
function GlassIndicators({
	onOpenAccount,
	onLock,
}: {
	onOpenAccount: () => void;
	onLock: () => void;
}) {
	const { sleepTimer } = usePlaylist();
	const player = usePlayer();
	const auth = useAuth();
	const keyClass = "deck-ind -my-3 px-2 py-3";

	return (
		<div className="-mr-2 flex shrink-0 items-center">
			{sleepTimer.isActive && (
				<span className="deck-ind deck-ind-lit px-2">
					Sleep {sleepTimer.untilVideoEnd ? "at end" : sleepTimer.minutesLeft}
				</span>
			)}
			<button
				type="button"
				onClick={player.toggleCaptions}
				aria-label="Captions"
				aria-pressed={player.captions}
				className={cn(keyClass, player.captions && "deck-ind-lit")}
			>
				<span className="md:hidden">CC</span>
				<span className="max-md:hidden">Captions</span>
			</button>
			<button
				type="button"
				onClick={onLock}
				aria-label="Lock the screen"
				className={keyClass}
			>
				Lock
			</button>
			<button
				type="button"
				onClick={onOpenAccount}
				aria-label="Account"
				className={cn(keyClass, auth.isAuthenticated && "deck-ind-lit")}
			>
				Account
			</button>
		</div>
	);
}

/**
 * Like toggle as a deck key: lights amber while the current video is liked.
 * Signed out, a dead Like key helps no one — the cap relabels to LOG IN and
 * starts the Google sign-in instead.
 */
function LikeKey({ videoId }: { videoId: string | null }) {
	const auth = useAuth();
	const { data: rating } = useVideoRating(videoId);
	const rateVideoMutation = useRateVideo();

	const isLiked = rating === "like";

	const handleClick = async () => {
		if (!videoId) return;
		try {
			await rateVideoMutation.mutateAsync({
				videoId,
				rating: isLiked ? "none" : "like",
			});
		} catch (e) {
			notify({
				message: (e as Error)?.message ?? "Failed to update rating.",
			});
		}
	};

	if (!auth.isAuthenticated) {
		return (
			<DeckKey
				label="Log In"
				ariaLabel="Sign in with Google"
				onClick={() => signIn("google")}
				icon={<LogIn />}
			/>
		);
	}

	return (
		<DeckKey
			label="Like"
			ariaLabel={isLiked ? "Unlike video" : "Like video"}
			onClick={handleClick}
			active={isLiked}
			disabled={!videoId}
			icon={<ThumbsUp className={cn(isLiked && "fill-current")} />}
		/>
	);
}
