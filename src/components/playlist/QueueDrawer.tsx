"use client";

import type { DragEndEvent } from "@dnd-kit/core";
import { RefreshCw } from "lucide-react";
import { Drawer } from "vaul";
import { LcdLines } from "~/components/playlist/LcdLines";
import { QueueList } from "~/components/playlist/QueueList";
import { DeckKey } from "~/components/ui/DeckKey";
import { formatHours } from "~/lib/formatTime";
import { useTouchScrollGuard } from "~/lib/useTouchScrollGuard";
import { cn } from "~/lib/utils";
import type {
	YouTubePlaylistItem,
	YouTubePlaylistSnippet,
} from "~/lib/youtube";

/**
 * The tape rack: a panel that slides over from the right with the queue.
 *
 * Its own LCD and keys stay put while the tapes scroll. `handleOnly` stops
 * vaul's drag-to-dismiss from fighting reordering and swipes inside the list;
 * it closes with its key, Escape or a tap beside it.
 * @example <QueueDrawer open={open} onOpenChange={setOpen} items={items} currentVideoId={id} canEdit ... />
 */
export function QueueDrawer({
	open,
	onOpenChange,
	items,
	currentVideoId,
	canEdit,
	hasMore,
	snippet,
	isRefreshing,
	onSelectVideo,
	onEjectItem,
	onDragEnd,
	onLoadMore,
	onRefresh,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	items: YouTubePlaylistItem[];
	currentVideoId: string | undefined;
	canEdit: boolean;
	hasMore: boolean | undefined;
	snippet?: YouTubePlaylistSnippet | null;
	isRefreshing?: boolean;
	onSelectVideo: (videoId?: string) => void;
	onEjectItem: (item: YouTubePlaylistItem) => void;
	onDragEnd: (event: DragEndEvent) => void;
	onLoadMore: () => Promise<void>;
	onRefresh: () => Promise<void>;
}) {
	const touchScrollGuard = useTouchScrollGuard();

	return (
		<Drawer.Root
			direction="right"
			open={open}
			onOpenChange={onOpenChange}
			handleOnly
		>
			<Drawer.Portal>
				<Drawer.Overlay className="fixed inset-0 z-50 bg-black/60" />
				<Drawer.Content
					aria-describedby={undefined}
					className="tape-rack fixed inset-y-0 right-0 z-50 flex w-[calc(100%-1.75rem)] flex-col pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] outline-none sm:max-w-md"
				>
					<Drawer.Title className="sr-only">Queue</Drawer.Title>
					<div className="flex items-stretch gap-2 p-3">
						<div className="deck-lcd min-w-0 flex-1 px-3 py-2">
							<LcdLines
								title={snippet?.title ?? "Queue"}
								detail={queueSummary(items, currentVideoId, hasMore, snippet)}
							/>
						</div>
						<DeckKey
							label=""
							ariaLabel="Refresh playlist"
							onClick={() => void onRefresh()}
							disabled={isRefreshing}
							icon={
								<RefreshCw className={cn(isRefreshing && "animate-spin")} />
							}
						/>
						<DeckKey label="Close" onClick={() => onOpenChange(false)} />
					</div>
					{canEdit && (
						<p className="engraved-text -mt-1 pb-2 text-center font-(family-name:--font-dot) text-[#8a7961] text-[11px] uppercase tracking-[0.12em] [@media(hover:hover)]:hidden">
							Swipe left to eject
						</p>
					)}
					<div
						{...touchScrollGuard}
						className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 pt-0.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
					>
						<QueueList
							items={items}
							currentVideoId={currentVideoId}
							canEdit={canEdit}
							hasMore={hasMore}
							onSelectVideo={onSelectVideo}
							onEjectItem={onEjectItem}
							onDragEnd={onDragEnd}
							onLoadMore={onLoadMore}
						/>
					</div>
				</Drawer.Content>
			</Drawer.Portal>
		</Drawer.Root>
	);
}

/** "4 of 120", plus the hours left once every page is loaded. */
function queueSummary(
	items: YouTubePlaylistItem[],
	currentVideoId: string | undefined,
	hasMore: boolean | undefined,
	snippet: YouTubePlaylistSnippet | null | undefined,
) {
	const index = items.findIndex((item) => item.videoId === currentVideoId);
	if (index === -1) return "";

	const total = hasMore ? (snippet?.itemCount ?? items.length) : items.length;
	const position = `${index + 1} of ${total}`;
	if (hasMore) return position;

	const seconds = items
		.slice(index)
		.reduce((sum, item) => sum + (item.durationSeconds ?? 0), 0);
	return `${position} · ${formatHours(seconds)} left`;
}
