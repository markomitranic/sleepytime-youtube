"use client";

import { useEffect, useState } from "react";
import { useSleepyActions } from "~/components/SleepyFadeoutContext";
import { SevenSegment } from "~/components/ui/SegmentDisplay";

const CHECK_MS = 5000;

/**
 * A very dim clock on a black screen, for when the machine is done for the
 * night. Any touch wakes the player behind it.
 *
 * The digits drift a little every minute, so an OLED screen never holds the
 * same picture all night.
 * @example {isResting && isFadedOut && <BedsideClock />}
 */
export function BedsideClock() {
	const { wake } = useSleepyActions();
	const [time, setTime] = useState(readTime);

	useEffect(() => {
		const interval = setInterval(() => setTime(readTime()), CHECK_MS);
		return () => clearInterval(interval);
	}, []);

	const minute = Number(time.slice(-2));
	const driftX = ((minute * 7) % 41) - 20;
	const driftY = ((minute * 11) % 61) - 30;

	return (
		<button
			type="button"
			aria-label="Wake controls"
			data-wake-shield
			onClick={wake}
			className="fixed inset-0 z-[60] grid cursor-default animate-in place-items-center bg-black duration-3000 fade-in"
		>
			<span
				className="opacity-25"
				style={{ transform: `translate(${driftX}px, ${driftY}px)` }}
			>
				<SevenSegment text={time} height={72} className="gap-1.5" />
			</span>
		</button>
	);
}

function readTime() {
	const { hour12 } = new Intl.DateTimeFormat([], {
		hour: "numeric",
	}).resolvedOptions();
	return new Date()
		.toLocaleTimeString("en", {
			hour: "numeric",
			minute: "2-digit",
			hourCycle: hour12 ? "h12" : "h23",
		})
		.replace(/[^\d:]/g, "");
}
