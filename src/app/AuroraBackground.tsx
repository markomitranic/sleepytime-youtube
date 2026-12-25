"use client";

import type { Ref } from "react";
import { useSleepyFadeout } from "~/components/SleepyFadeoutContext";
import { cn } from "~/lib/utils";

/**
 * The room's drifting glow, gone while the UI sleeps.
 *
 * Its blobs are the app's largest animated layers, so each page mounts exactly
 * one instead of stacking covered copies.
 * @example <AuroraBackground />
 */
export function AuroraBackground({
	ref,
	className,
}: {
	ref?: Ref<HTMLDivElement>;
	className?: string;
}) {
	const { isFadedOut } = useSleepyFadeout();

	if (isFadedOut) return null;
	return (
		<div
			ref={ref}
			className={cn("aurora-background", className)}
			aria-hidden="true"
		/>
	);
}
