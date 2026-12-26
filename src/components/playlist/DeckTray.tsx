"use client";

import { useEffect } from "react";
import { useTouchScrollGuard } from "~/lib/useTouchScrollGuard";
import { cn } from "~/lib/utils";

/**
 * The tray door shell: slides out of the deck's top edge, hovering over the
 * bottom of the video window, its lower lip tucked behind the chassis so it
 * reads as part of the machine. Playlists and Account both open this door.
 *
 * Render it inside a `relative` wrapper around the deck — it anchors to the
 * wrapper's top, centered at 90% width capped at 600px. Escape and the
 * invisible scrim shut it; content scrolls inside; the lip label names the bay.
 * @example <DeckTray open={open} onOpenChange={setOpen} label="Playlists">…</DeckTray>
 */
export function DeckTray({
	open,
	onOpenChange,
	label,
	children,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	label: string;
	children: React.ReactNode;
}) {
	const touchScrollGuard = useTouchScrollGuard();

	useEffect(() => {
		if (!open) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") onOpenChange(false);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [open, onOpenChange]);

	return (
		<>
			{open && (
				<button
					type="button"
					aria-label={`Close ${label.toLowerCase()}`}
					className="fixed inset-0 z-10 cursor-default"
					onClick={() => onOpenChange(false)}
				/>
			)}
			<section
				aria-label={label}
				inert={!open}
				className={cn(
					"deck-tray absolute inset-x-0 bottom-[calc(100%-1.25rem)] z-20 mx-auto flex w-[90%] max-w-[600px] max-h-[calc(100dvh-17rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col pb-3 transition-[translate,opacity] duration-500 ease-out md:max-h-[max(42dvh,22rem)] short:max-h-[calc(100dvh-9.5rem)]",
					!open && "pointer-events-none translate-y-6 opacity-0",
				)}
			>
				<p className="px-5 pt-2.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.3em] text-[#a08f75]">
					{label}
				</p>

				<div
					{...touchScrollGuard}
					className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 pb-2"
				>
					{children}
				</div>
			</section>
		</>
	);
}
