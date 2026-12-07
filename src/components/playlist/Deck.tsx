"use client";

import { ListVideo, LogIn, Moon, SkipForward, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "~/components/auth/AuthContext";
import { usePlayer } from "~/components/playlist/PlayerContext";
import { usePlaylist } from "~/components/playlist/PlaylistContext";
import { useSleepyFadeout } from "~/components/SleepyFadeoutContext";
import { MetalPlayButton } from "~/components/ui/MetalPlayButton";
import { SegmentBar, SevenSegmentTime } from "~/components/ui/SegmentDisplay";
import { useRateVideo, useVideoRating } from "~/lib/queries";
import { cn } from "~/lib/utils";
import type { YouTubePlaylistItem } from "~/lib/youtube";

/**
 * The deck: one hi-fi faceplate below the video holding everything.
 *
 * LCD window on the left carries all text in the phosphor color — title,
 * channel, seven-segment elapsed/remaining and a segment progress bar — plus
 * the CAPTIONS / SLEEP / LOCK / ACCOUNT words printed on the glass. The
 * right side is hardware: a 2x2 key grid (Playlists, Like, Sleep, Next) and the knurled
 * queue knob — the big control opens the queue; play/pause lives on the
 * video and the spacebar. The knob still backlights while playing (the
 * deck's life sign). Replaces both the old RemoteStrip and the bottom nav
 * on this screen. Owns the spacebar shortcut and the sleepy fade: when idle
 * the chrome (chassis + hardware) dims to 30% while the LCD only drops to
 * 50%, so the glass stays readable longest. The chassis face is its own
 * absolute layer because a child can never be more opaque than its parent.
 * @example <Deck current={item} currentVideoId={id} isPlaying onPlayPause={fn} onNext={fn} onOpenQueue={fn} onOpenPlaylists={fn} />
 */
export function Deck({
	current,
	currentVideoId,
	isPlaying,
	onPlayPause,
	onNext,
	onOpenQueue,
	onOpenPlaylists,
	onOpenAccount,
	playlistsOpen = false,
	onOpenSleep,
	onLock,
}: {
	current: YouTubePlaylistItem | undefined;
	currentVideoId: string | undefined;
	isPlaying: boolean;
	onPlayPause: () => void;
	onNext: () => void;
	onOpenQueue: () => void;
	onOpenPlaylists: () => void;
	onOpenAccount?: () => void;
	/** Lights the PLAYLISTS key while its tray is out */
	playlistsOpen?: boolean;
	/** Opens the sleep timer tray */
	onOpenSleep?: () => void;
	/** Clamps the lock screen shut over the whole machine */
	onLock?: () => void;
}) {
	const { isFadedOut } = useSleepyFadeout();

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
		<div className="shrink-0 px-2.5 pt-3 pb-[env(safe-area-inset-bottom)]">
			<div className="relative flex flex-wrap items-stretch gap-3 p-3.5 md:gap-4">
				<div
					className={cn(
						"deck-chassis absolute inset-0 transition-opacity duration-1000",
						isFadedOut && "opacity-30",
					)}
				/>
				{/* The LCD window: all text lives in the glass */}
				<div
					className={cn(
						"deck-lcd flex min-w-0 flex-1 flex-col justify-between gap-2 px-3.5 py-2.5 transition-opacity duration-1000 max-md:basis-full",
						isFadedOut && "opacity-50",
					)}
				>
					<h2 className="phos-text truncate font-(family-name:--font-dot) text-base uppercase tracking-[0.05em]">
						{current?.title ?? ""}
					</h2>
					<div className="flex items-center justify-between gap-3">
						<p className="min-w-0 truncate font-(family-name:--font-dot) text-[11px] uppercase tracking-[0.16em] text-(--phosphor) opacity-50">
							{current?.channelTitle ?? ""}
						</p>
						<GlassIndicators
							onOpenSleep={onOpenSleep}
							onOpenAccount={onOpenAccount}
							onLock={onLock}
						/>
					</div>
					<TimeReadout />
				</div>

				{/* The hardware: 2x2 key grid + play knob */}
				<div
					className={cn(
						"relative flex shrink-0 items-center gap-3 transition-opacity duration-1000 md:gap-4 max-md:flex-1 max-md:justify-end",
						isFadedOut && "opacity-30",
					)}
				>
					<div className="grid grid-cols-2 gap-2">
						<DeckKey
							label="Playlists"
							ariaLabel="Open playlists"
							onClick={onOpenPlaylists}
							active={playlistsOpen}
							icon={<EjectIcon />}
						/>
						<LikeKey videoId={currentVideoId ?? null} />
						<SleepKey onOpenSleep={onOpenSleep} />
						<DeckKey
							label="Next"
							ariaLabel="Next video"
							onClick={onNext}
							icon={<SkipForward />}
						/>
					</div>
					<MetalPlayButton
						isPlaying={isPlaying}
						onClick={onOpenQueue}
						ariaLabel="Open queue"
						icon={<ListVideo className="h-7 w-7" />}
					/>
				</div>
			</div>
			{/* VCR feet: two wide dark-metal legs the chassis rests on */}
			<div
				className={cn(
					"flex h-3 justify-between px-[9%] transition-opacity duration-1000",
					isFadedOut && "opacity-30",
				)}
			>
				<span className="deck-foot" aria-hidden />
				<span className="deck-foot" aria-hidden />
			</div>
		</div>
	);
}

/**
 * Elapsed / progress / remaining row. The segment bar doubles as a scrubber,
 * since the curtain covers YouTube's own: drag previews the target on the
 * cells and both readouts, release seeks. Arrow keys nudge ±15s.
 */
function TimeReadout() {
	const player = usePlayer();
	const [scrubTime, setScrubTime] = useState<number | null>(null);

	const time = scrubTime ?? player.currentTime;
	const progress = player.duration > 0 ? time / player.duration : 0;
	const remaining = Math.max(0, player.duration - time);

	function timeAt(e: React.PointerEvent<HTMLDivElement>) {
		const rect = e.currentTarget.getBoundingClientRect();
		const ratio = (e.clientX - rect.left) / rect.width;
		return Math.min(1, Math.max(0, ratio)) * player.duration;
	}

	function seekTo(seconds: number) {
		const target = Math.min(player.duration, Math.max(0, seconds));
		player.playerInstance?.seekTo(target, true);
		player.updateProgress(target, player.duration);
	}

	function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
		if (player.duration <= 0) return;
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
		if (e.key === "ArrowLeft") seekTo(player.currentTime - 15);
		if (e.key === "ArrowRight") seekTo(player.currentTime + 15);
	}

	return (
		<div className="flex items-center gap-3.5">
			<SevenSegmentTime seconds={time} />
			<div
				role="slider"
				tabIndex={0}
				aria-label="Seek"
				aria-valuemin={0}
				aria-valuemax={Math.round(player.duration)}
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
			{player.duration > 0 && (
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
 * CAPTIONS / SLEEP / LOCK / ACCOUNT — words printed on the LCD glass, hi-fi
 * indicator style: ghost when off, lit amber when live. Small visuals,
 * oversized tap targets. CAPTIONS toggles subtitles (lit while on), SLEEP
 * opens the timer tray (lit while armed), LOCK clamps the lock screen shut,
 * ACCOUNT opens the account tray (lit when signed in) or starts the Google
 * sign-in when signed out.
 */
function GlassIndicators({
	onOpenSleep,
	onOpenAccount,
	onLock,
}: {
	onOpenSleep?: () => void;
	onOpenAccount?: () => void;
	onLock?: () => void;
}) {
	const playlist = usePlaylist();
	const player = usePlayer();
	const auth = useAuth();
	const timerOn = playlist.sleepTimer.isActive;
	const indClass = "deck-ind -my-2 px-2 py-2 font-(family-name:--font-dot)";

	return (
		<div className="relative z-10 flex shrink-0 items-center">
			<button
				type="button"
				onClick={player.toggleCaptions}
				aria-label="Captions"
				aria-pressed={player.captions}
				className={cn(indClass, player.captions && "deck-ind-lit")}
			>
				Captions
			</button>
			<button
				type="button"
				onClick={onOpenSleep}
				aria-label={
					timerOn ? "Sleep timer armed. Tap to change." : "Set sleep timer"
				}
				className={cn(indClass, timerOn && "deck-ind-lit")}
			>
				Sleep
			</button>
			<button
				type="button"
				onClick={onLock}
				aria-label="Lock the screen"
				className={indClass}
			>
				Lock
			</button>
			{auth.isAuthenticated ? (
				<button
					type="button"
					onClick={onOpenAccount}
					aria-label="Account"
					className={cn(indClass, "deck-ind-lit")}
				>
					Account
				</button>
			) : (
				<button
					type="button"
					onClick={() => signIn("google")}
					aria-label="Sign in with Google"
					className={indClass}
				>
					Account
				</button>
			)}
		</div>
	);
}

/**
 * One faceted transport key: icon + engraved all-caps legend, landscape.
 * Renders a Link when `href` is given, a button otherwise. `active` lights
 * the cap amber (a status lamp on the hardware).
 * @example <DeckKey label="Next" ariaLabel="Next video" onClick={next} icon={<SkipForward />} />
 */
function DeckKey({
	icon,
	label,
	ariaLabel,
	onClick,
	href,
	active = false,
	disabled = false,
}: {
	icon: React.ReactNode;
	label: string;
	ariaLabel: string;
	onClick?: () => void;
	href?: string;
	active?: boolean;
	disabled?: boolean;
}) {
	const content = (
		<>
			<span
				className={cn(
					"shrink-0 drop-shadow-[0_1px_0_rgba(0,0,0,0.7)] [&>svg]:h-4 [&>svg]:w-4",
					active && "text-(--lamp)",
				)}
			>
				{icon}
			</span>
			<span
				className={cn(
					"text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#8a7961]",
					active && "text-(--lamp)",
				)}
			>
				{label}
			</span>
		</>
	);
	const className = cn(
		"deck-key flex min-h-11 min-w-28 items-center gap-2 px-3 text-left",
		disabled && "opacity-40",
	);

	if (href) {
		return (
			<Link href={href} aria-label={ariaLabel} className={className}>
				{content}
			</Link>
		);
	}
	return (
		<button
			type="button"
			onClick={onClick}
			disabled={disabled}
			aria-label={ariaLabel}
			aria-pressed={active || undefined}
			className={className}
		>
			{content}
		</button>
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
			toast.error((e as Error)?.message ?? "Failed to update rating.");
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

/**
 * Sleep timer as a deck key: opens the timer tray, lights amber while armed.
 */
function SleepKey({ onOpenSleep }: { onOpenSleep?: () => void }) {
	const playlist = usePlaylist();
	const timerOn = playlist.sleepTimer.isActive;

	return (
		<DeckKey
			label="Sleep"
			ariaLabel={
				timerOn ? "Sleep timer armed. Tap to change." : "Set sleep timer"
			}
			active={timerOn}
			onClick={onOpenSleep}
			icon={<Moon className={cn(timerOn && "fill-current")} />}
		/>
	);
}

/** Eject glyph (lucide has none): triangle over a line, stroke-styled to match. */
function EjectIcon() {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<path d="M12 5l7 9H5l7-9z" />
			<path d="M5 19h14" />
		</svg>
	);
}
