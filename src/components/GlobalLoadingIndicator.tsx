"use client";

import { useIsMutating } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { EDIT_PLAYLIST_KEY } from "~/lib/queries";

/** "Saving…" pill, shown while a playlist edit is on its way to YouTube. */
export function GlobalLoadingIndicator() {
	const isSaving = useIsMutating({ mutationKey: EDIT_PLAYLIST_KEY }) > 0;
	if (!isSaving) return null;

	return (
		<div className="fixed top-3 left-3 z-50">
			<div className="flex items-center gap-2 bg-background/95 rounded-full px-3 py-1.5 shadow-md border border-border/50">
				<Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
				<span className="text-xs text-muted-foreground">Saving…</span>
			</div>
		</div>
	);
}
