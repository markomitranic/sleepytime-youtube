"use client";

import { useIsMutating } from "@tanstack/react-query";
import { takeNoticeAction, useNotice } from "~/lib/deckNotice";
import { EDIT_PLAYLIST_KEY } from "~/lib/queries";

/**
 * The two text lines of an LCD window: a title over a quieter detail, with
 * `children` at the end of the second line.
 *
 * Every LCD speaks for the whole machine: a notice takes both lines over, its
 * action lit where `children` were, and playlist edits show as "Saving…".
 * @example <LcdLines title="Bob Ross" detail="4 of 120" />
 */
export function LcdLines({
	title,
	detail,
	children,
}: {
	title: string;
	detail: string;
	children?: React.ReactNode;
}) {
	const notice = useNotice();
	const isSaving = useIsMutating({ mutationKey: EDIT_PLAYLIST_KEY }) > 0;

	return (
		<div className="relative z-10 h-12 font-(family-name:--font-dot) uppercase">
			<div
				role="status"
				className="flex h-full items-center justify-between gap-4 empty:h-0"
			>
				{notice && (
					<>
						<p className="phos-text line-clamp-2 text-[15px] leading-[1.4] tracking-[0.03em]">
							{notice.message}
						</p>
						{notice.action && (
							<button
								type="button"
								onClick={takeNoticeAction}
								className="deck-ind deck-ind-lit -my-2 -mr-2 px-3 py-4 text-sm"
							>
								{notice.action.label}
							</button>
						)}
					</>
				)}
			</div>
			{!notice && (
				<div className="-mt-px flex h-full flex-col justify-between">
					<h2 className="phos-text truncate text-base tracking-[0.05em]">
						{title}
					</h2>
					<div className="flex items-center justify-between gap-3">
						<p className="min-w-0 truncate text-[11px] tracking-[0.12em] text-(--phosphor) opacity-80">
							{isSaving ? "Saving…" : detail}
						</p>
						{children}
					</div>
				</div>
			)}
		</div>
	);
}
