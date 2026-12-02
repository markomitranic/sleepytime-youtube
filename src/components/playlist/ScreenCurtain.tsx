"use client";

import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePlayer } from "~/components/playlist/PlayerContext";
import {
	useSleepyFadeout,
	WakeShield,
} from "~/components/SleepyFadeoutContext";

const SEEK_STEP_SECONDS = 15;
const SEEK_SETTLE_MS = 600;

/**
 * The video's curtain, driven by the app-wide idle fade.
 *
 * Faded: invisible and blocking, so a sleepy tap only wakes the UI.
 * Awake: a click-through play/pause icon over the embed's own button, so the
 * tap lands on the real embed, flanked by ±15s seek buttons. Phones skip it
 * entirely: their embed already reveals controls on the first tap instead of
 * toggling playback.
 * @example <ScreenCurtain isPlaying={player.isPlaying} />
 */
export function ScreenCurtain({ isPlaying }: { isPlaying: boolean }) {
	const { isFadedOut } = useSleepyFadeout();
	const seek = useSeekBurst();
	const Icon = isPlaying ? Pause : Play;

	return (
		<div className="contents phone:hidden">
			{isFadedOut ? (
				<WakeShield />
			) : (
				<div className="pointer-events-none absolute top-1/2 left-1/2 z-30 flex -translate-x-1/2 -translate-y-1/2 items-center gap-8">
					<SeekButton
						direction={-1}
						pending={seek.pending}
						onPress={seek.nudge}
					/>
					<div
						aria-hidden
						className="grid size-24 place-items-center rounded-full bg-black text-white"
					>
						<Icon className="size-11" fill="currentColor" strokeWidth={0} />
					</div>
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
				className="pointer-events-auto relative grid size-16 cursor-pointer place-items-center rounded-full bg-black text-white transition-transform duration-100 active:scale-90"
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
