"use client";

import { useSleepyFadeout } from "~/components/SleepyFadeoutContext";
import { cn } from "~/lib/utils";

/**
 * The machine's body, filling its `relative` parent behind screen and deck.
 * Fades to black while the UI sleeps. The home fold cuts a window into it
 * through `data-player-cabinet`.
 * @example <div className="relative isolate"><Cabinet />…</div>
 */
export function Cabinet() {
	const { isFadedOut } = useSleepyFadeout();

	return (
		<div
			data-player-cabinet
			aria-hidden
			className={cn(
				"cabinet absolute inset-0 -z-10 transition-opacity duration-1000",
				isFadedOut && "opacity-0",
			)}
		/>
	);
}

/**
 * Speaker grilles in whatever room the 16:9 screen leaves inside its size
 * container: one below it when tall, one on each side when wide, none when
 * the screen fills the space.
 * @example <div className="[container-type:size]"><SpeakerGrilles /></div>
 */
export function SpeakerGrilles() {
	const { isFadedOut } = useSleepyFadeout();
	const grilleClass = cn(
		"speaker-grille absolute hidden transition-opacity duration-1000",
		isFadedOut && "opacity-0",
	);

	return (
		<div aria-hidden className="pointer-events-none">
			<div
				className={cn(
					grilleClass,
					"inset-x-2.5 top-[calc(100cqw*9/16+1.5rem)] bottom-0 place-items-center [@container_(max-aspect-ratio:4/3)]:grid",
				)}
			>
				<span className="badge-plate">Sleepytime</span>
			</div>
			<div
				className={cn(
					grilleClass,
					"top-2.5 bottom-0 left-2.5 w-[calc((100cqw-177.78cqh)/2-0.875rem)] [@container_(min-aspect-ratio:21/10)]:block",
				)}
			/>
			<div
				className={cn(
					grilleClass,
					"top-2.5 right-2.5 bottom-0 w-[calc((100cqw-177.78cqh)/2-0.875rem)] [@container_(min-aspect-ratio:21/10)]:block",
				)}
			/>
		</div>
	);
}
