import { cn } from "~/lib/utils";

/**
 * The knurled metal cap every knob on the machine is turned from.
 *
 * Fills its `relative` parent, which owns the size and the behavior. While
 * `lit`, the rim glows and the cap is backlit in the phosphor color.
 * @example <button className="relative size-20"><KnobFace lit={isPlaying} /></button>
 */
export function KnobFace({ lit }: { lit: boolean }) {
	return (
		<span aria-hidden className="pointer-events-none absolute inset-0">
			<span
				className="absolute inset-0 rounded-full"
				style={{
					background:
						"repeating-conic-gradient(from 0deg, rgba(255,255,255,0.13) 0deg 3deg, rgba(0,0,0,0.10) 3deg 6deg)",
					boxShadow:
						"0 3px 10px rgba(0,0,0,0.5), 0 1px 3px rgba(0,0,0,0.3), inset 0 1px 1px rgba(255,255,255,0.08)",
				}}
			/>
			<span
				className={cn(
					"absolute inset-0 rounded-full transition-opacity duration-500",
					lit
						? "opacity-30 drop-shadow-[0_0_4px_var(--phosphor-glow)]"
						: "opacity-12",
				)}
				style={{
					background:
						"repeating-conic-gradient(from 0deg, var(--phosphor) 0deg 3deg, transparent 3deg 6deg)",
				}}
			/>
			<span
				className="absolute inset-[3px] rounded-full"
				style={{
					background: [
						"radial-gradient(circle at 50% 28%, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0.1) 18%, transparent 42%)",
						"repeating-radial-gradient(circle at 50% 50%, rgba(0,0,0,0.12) 0px, transparent 1px, transparent 3px, rgba(0,0,0,0.12) 3px)",
						"linear-gradient(155deg, #cdc3b8 0%, #a89888 30%, #8a7a6e 50%, #a09080 70%, #c0b6aa 100%)",
					].join(", "),
					boxShadow:
						"inset 0 2px 4px rgba(255,255,255,0.4), inset 0 -2px 4px rgba(0,0,0,0.25)",
				}}
			/>
			<span
				className={cn(
					"absolute inset-[3px] rounded-full transition-opacity duration-500",
					lit ? "opacity-30" : "opacity-0",
				)}
				style={{
					background:
						"radial-gradient(circle at 50% 45%, var(--phosphor) 0%, transparent 72%)",
				}}
			/>
		</span>
	);
}
