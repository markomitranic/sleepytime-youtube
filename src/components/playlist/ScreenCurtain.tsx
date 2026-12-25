"use client";

import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePlayer } from "~/components/playlist/PlayerContext";
import {
	useSleepyActions,
	useSleepyFadeout,
} from "~/components/SleepyFadeoutContext";
import { cn } from "~/lib/utils";

const SEEK_STEP_SECONDS = 15;
const SEEK_SETTLE_MS = 600;
const DOUBLE_TAP_MS = 300;

/**
 * The video's curtain, driven by the app-wide idle fade.
 *
 * One tap surface toggles it like YouTube's controls: a tap on the faded screen
 * only wakes it, a tap on the awake curtain hides it, and a double tap on either
 * outer third seeks. Awake, it shows play/pause flanked by ±15s seek buttons,
 * and leaves the bottom strip to the embed's own control bar. Phones skip it
 * entirely: their embed already reveals controls on the first tap instead of
 * toggling playback.
 * @example <ScreenCurtain isPlaying={player.isPlaying} onPlayPause={toggle} />
 */
export function ScreenCurtain({
	isPlaying,
	onPlayPause,
}: {
	isPlaying: boolean;
	onPlayPause: () => void;
}) {
	const { isFadedOut } = useSleepyFadeout();
	const seek = useSeekBurst();
	const tap = useCurtainTaps(seek);
	const Icon = isPlaying ? Pause : Play;

	return (
		<div className="contents phone:hidden">
			<button
				type="button"
				tabIndex={-1}
				aria-label={isFadedOut ? "Show controls" : "Hide controls"}
				data-wake-shield
				onClick={tap}
				className={cn(
					"absolute inset-x-0 top-0 z-40 cursor-default touch-manipulation border-0 bg-transparent p-0",
					isFadedOut ? "bottom-0" : "bottom-14",
				)}
			/>

			{!isFadedOut && (
				<div className="pointer-events-none absolute top-1/2 left-1/2 z-50 flex -translate-x-1/2 -translate-y-1/2 items-center gap-8">
					<SeekButton
						direction={-1}
						pending={seek.pending}
						onPress={seek.nudge}
					/>
					<button
						type="button"
						aria-label={isPlaying ? "Pause" : "Play"}
						onClick={onPlayPause}
						className="pointer-events-auto grid size-24 cursor-pointer touch-manipulation place-items-center rounded-full bg-black text-white transition-transform duration-100 active:scale-95"
					>
						<Icon className="size-11" fill="currentColor" strokeWidth={0} />
					</button>
					<SeekButton
						direction={1}
						pending={seek.pending}
						onPress={seek.nudge}
					/>
				</div>
			)}
		</div>
	);
}

function SeekButton({
	direction,
	pending,
	onPress,
}: {
	direction: -1 | 1;
	pending: number;
	onPress: (seconds: number) => void;
}) {
	const isBack = direction === -1;
	const Icon = isBack ? RotateCcw : RotateCw;
	const amassed = Math.sign(pending) === direction ? Math.abs(pending) : 0;

	return (
		<div className="relative">
			<button
				type="button"
				aria-label={
					isBack
						? `Back ${SEEK_STEP_SECONDS} seconds`
						: `Forward ${SEEK_STEP_SECONDS} seconds`
				}
				onClick={() => onPress(direction * SEEK_STEP_SECONDS)}
				className="pointer-events-auto relative grid size-16 cursor-pointer touch-manipulation place-items-center rounded-full bg-black text-white transition-transform duration-100 active:scale-90"
			>
				<Icon className="size-10" strokeWidth={1.75} />
				<span className="absolute pt-0.5 font-semibold text-[11px] tabular-nums">
					{SEEK_STEP_SECONDS}
				</span>
			</button>

			{amassed > 0 && (
				<span
					key={amassed}
					className={`absolute top-1/2 -translate-y-1/2 animate-in rounded-full bg-black px-3 py-1.5 font-semibold text-sm text-white tabular-nums duration-150 zoom-in-75 fade-in ${isBack ? "right-full mr-3" : "left-full ml-3"}`}
				>
					{isBack ? "−" : "+"}
					{amassed}s
				</span>
			)}
		</div>
	);
}

/**
 * Sums rapid seek presses into one jump, fired once presses settle.
 * @example const seek = useSeekBurst(); seek.nudge(15); // +15s after 600ms
 */
function useSeekBurst() {
	const { playerInstance } = usePlayer();
	const [pending, setPending] = useState(0);
	const pendingRef = useRef(0);
	const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

	useEffect(() => () => clearTimeout(timerRef.current), []);

	function nudge(seconds: number) {
		pendingRef.current += seconds;
		setPending(pendingRef.current);
		clearTimeout(timerRef.current);

		timerRef.current = setTimeout(() => {
			const target =
				(playerInstance?.getCurrentTime() ?? 0) + pendingRef.current;
			playerInstance?.seekTo(Math.max(0, target), true);
			pendingRef.current = 0;
			setPending(0);
		}, SEEK_SETTLE_MS);
	}

	return { pending, nudge };
}

/**
 * YouTube-style taps on the curtain surface. A tap toggles the curtain, a
 * double tap on an outer third seeks, and more taps keep adding while that
 * seek is pending. Hiding from an outer third waits out the double tap window.
 * @example const tap = useCurtainTaps(seek); <button onClick={tap} />
 */
function useCurtainTaps(seek: ReturnType<typeof useSeekBurst>) {
	const { isFadedOut } = useSleepyFadeout();
	const { wake, fadeOut } = useSleepyActions();
	const lastTapRef = useRef({ side: 0, at: 0 });
	const hideTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

	useEffect(() => () => clearTimeout(hideTimerRef.current), []);

	return function tap(event: React.MouseEvent<HTMLElement>) {
		const side = sideOf(event);
		const now = Date.now();
		const last = lastTapRef.current;
		const isDoubleTap = last.side === side && now - last.at < DOUBLE_TAP_MS;
		const isSeeking = Math.sign(seek.pending) === side;
		lastTapRef.current = { side, at: now };
		clearTimeout(hideTimerRef.current);

		if (side !== 0 && (isDoubleTap || isSeeking)) {
			wake();
			seek.nudge(side * SEEK_STEP_SECONDS);
			return;
		}
		if (isFadedOut) {
			wake();
			return;
		}
		if (side === 0) {
			fadeOut();
			return;
		}

		hideTimerRef.current = setTimeout(fadeOut, DOUBLE_TAP_MS);
	};
}

function sideOf(event: React.MouseEvent<HTMLElement>) {
	const { left, width } = event.currentTarget.getBoundingClientRect();
	const x = (event.clientX - left) / width;
	if (x < 1 / 3) return -1;
	if (x > 2 / 3) return 1;
	return 0;
}
