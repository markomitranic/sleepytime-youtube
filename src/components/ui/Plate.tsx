"use client";

import { usePathname } from "next/navigation";
import { cn } from "~/lib/utils";

/**
 * The stack of small engraved notices pinned to the bottom of the page.
 * On the player it sits above the deck, so it never covers the controls.
 * @example <PlateStack><Plate>No tracking.</Plate></PlateStack>
 */
export function PlateStack({ children }: { children: React.ReactNode }) {
	const isPlayer = usePathname() === "/player";

	return (
		<div
			className={cn(
				"pointer-events-none fixed inset-x-4 z-50 mx-auto flex max-w-sm flex-col gap-3",
				isPlayer
					? "bottom-[calc(17rem+env(safe-area-inset-bottom))] md:bottom-44"
					: "bottom-[calc(1rem+env(safe-area-inset-bottom))]",
			)}
		>
			{children}
		</div>
	);
}

/**
 * One brushed-graphite plate inside a `PlateStack`.
 * @example <Plate label="Install app"><p>…</p><DeckKey label="Okay" /></Plate>
 */
export function Plate({
	label,
	children,
}: {
	label: string;
	children: React.ReactNode;
}) {
	return (
		<section
			aria-label={label}
			className="engraved-plate engraved-text pointer-events-auto flex items-center gap-4 p-3 pl-4 text-[13px] text-[#c9b99c] leading-snug"
		>
			{children}
		</section>
	);
}
