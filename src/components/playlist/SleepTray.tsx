"use client";

import { useEffect, useRef, useState } from "react";
import { DeckTray } from "~/components/playlist/DeckTray";
import { usePlaylist } from "~/components/playlist/PlaylistContext";
import { DeckKey } from "~/components/ui/DeckKey";
import { KnobFace } from "~/components/ui/KnobFace";
import { playKeyClick } from "~/lib/keySound";
import { cn } from "~/lib/utils";

const MAX_MINUTES = 180;
const STEP_MINUTES = 5;
const DIAL_START_DEG = -150;
const DIAL_SWEEP_DEG = 300;
const TICKS = Array.from({ length: 19 }, (_, i) => i * 10);

/**
 * The sleep bay: an egg-timer dial inside the DeckTray door.
 *
 * Opens at the minutes left on an armed timer, so it reads as the same dial
 * unwinding. Its keys arm the timer, stop it when dialed to off, or stop at
 * the end of the playing video; each shuts the door.
 * @example <SleepTray open={open} onOpenChange={setOpen} />
 */
export function SleepTray({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const playlist = usePlaylist();
	const { isActive, untilVideoEnd, durationMinutes, minutesLeft } =
		playlist.sleepTimer;
	const [minutes, setMinutes] = useState(durationMinutes);

	const openAtRef = useRef(durationMinutes);
	openAtRef.current = isActive
		? (minutesLeft ?? durationMinutes)
		: durationMinutes;
	useEffect(() => {
		if (open) setMinutes(openAtRef.current);
	}, [open]);

	function handleSet() {
		if (minutes === 0) playlist.deactivateSleepTimer();
		else playlist.setSleepTimer(minutes);
		onOpenChange(false);
	}

	function handleVideoEnd() {
		playlist.sleepAtVideoEnd();
		onOpenChange(false);
	}

	return (
		<DeckTray open={open} onOpenChange={onOpenChange} label="Sleep Timer">
			<div className="flex flex-col items-center gap-3 px-1 short:flex-row short:gap-5">
				<SleepDial minutes={minutes} onChange={setMinutes} />
				<div className="flex w-full max-w-sm gap-2 short:flex-col">
					<DeckKey
						label="End of video"
						onClick={handleVideoEnd}
						active={isActive && untilVideoEnd}
						disabled={!playlist.currentVideoId}
						className="flex-1 justify-center"
					/>
					<DeckKey
						label={minutes === 0 ? "Timer off" : `Start · ${minutes} min`}
						onClick={handleSet}
						active={minutes > 0}
						className="flex-1 justify-center"
					/>
				</div>
			</div>
		</DeckTray>
	);
}

/**
 * A knob to turn by dragging around it, or with the arrow keys. It clicks
 * every 5 minutes.
 */
function SleepDial({
	minutes,
	onChange,
}: {
	minutes: number;
	onChange: (minutes: number) => void;
}) {
	const dragRef = useRef<{ angle: number; minutes: number } | null>(null);

	function turnTo(next: number) {
		const stepped = Math.round(next / STEP_MINUTES) * STEP_MINUTES;
		const clamped = Math.min(MAX_MINUTES, Math.max(0, stepped));
		if (clamped === minutes) return;
		onChange(clamped);
		playKeyClick();
	}

	function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
		e.currentTarget.setPointerCapture(e.pointerId);
		dragRef.current = { angle: angleOf(e), minutes };
	}

	function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
		const drag = dragRef.current;
		if (!drag) return;
		const angle = angleOf(e);
		const turned = ((angle - drag.angle + 540) % 360) - 180;
		const next = drag.minutes + (turned / DIAL_SWEEP_DEG) * MAX_MINUTES;
		dragRef.current = {
			angle,
			minutes: Math.min(MAX_MINUTES, Math.max(0, next)),
		};
		turnTo(next);
	}

	function handlePointerEnd() {
		dragRef.current = null;
	}

	function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
		if (e.key === "ArrowRight" || e.key === "ArrowUp")
			turnTo(minutes + STEP_MINUTES);
		if (e.key === "ArrowLeft" || e.key === "ArrowDown")
			turnTo(minutes - STEP_MINUTES);
	}

	return (
		<div className="relative size-56 shrink-0 short:size-44">
			<svg viewBox="0 0 220 220" className="absolute inset-0" aria-hidden>
				{TICKS.map((tick) => (
					<DialTick key={tick} tick={tick} isLit={tick <= minutes} />
				))}
			</svg>
			<div
				role="slider"
				tabIndex={0}
				aria-label="Minutes until sleep"
				aria-valuemin={0}
				aria-valuemax={MAX_MINUTES}
				aria-valuenow={minutes}
				aria-valuetext={minutes === 0 ? "Off" : `${minutes} minutes`}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerEnd}
				onPointerCancel={handlePointerEnd}
				onKeyDown={handleKeyDown}
				className="absolute inset-[17%] cursor-grab touch-none rounded-full outline-none focus-visible:ring-1 focus-visible:ring-(--lamp) active:cursor-grabbing"
			>
				<KnobFace lit={minutes > 0} />
				<span
					aria-hidden
					className="absolute inset-0 transition-transform duration-75"
					style={{ transform: `rotate(${degreesAt(minutes)}deg)` }}
				>
					<span className="absolute top-[7%] left-1/2 h-[18%] w-[5px] -translate-x-1/2 rounded-full bg-[#2a1f18] shadow-[0_1px_0_rgba(255,255,255,0.35)]" />
				</span>
			</div>
		</div>
	);
}

/** One mark on the dial's scale, numbered every half hour. */
function DialTick({ tick, isLit }: { tick: number; isLit: boolean }) {
	const isNumbered = tick % 30 === 0;
	const degrees = degreesAt(tick);
	const radians = (degrees * Math.PI) / 180;

	return (
		<g
			className={cn(
				"transition-colors duration-150",
				isLit ? "text-(--lamp)" : "text-[#8a7961]",
			)}
		>
			<line
				x1="110"
				x2="110"
				y1="24"
				y2={isNumbered ? 33 : 29}
				stroke="currentColor"
				strokeWidth="2.5"
				transform={`rotate(${degrees} 110 110)`}
			/>
			{isNumbered && (
				<text
					x={(110 + 99 * Math.sin(radians)).toFixed(1)}
					y={(114 - 99 * Math.cos(radians)).toFixed(1)}
					fill="currentColor"
					textAnchor="middle"
					className="font-(family-name:--font-dot) text-[12px]"
				>
					{tick === 0 ? "OFF" : tick}
				</text>
			)}
		</g>
	);
}

function degreesAt(minutes: number) {
	return DIAL_START_DEG + (minutes / MAX_MINUTES) * DIAL_SWEEP_DEG;
}

function angleOf(e: React.PointerEvent<HTMLDivElement>) {
	const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
	const x = e.clientX - left - width / 2;
	const y = e.clientY - top - height / 2;
	return (Math.atan2(y, x) * 180) / Math.PI;
}
