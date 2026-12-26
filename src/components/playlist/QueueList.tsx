"use client";

import type { DragEndEvent, DragStartEvent, Modifier } from "@dnd-kit/core";
import {
	closestCenter,
	DndContext,
	DragOverlay,
	KeyboardSensor,
	PointerSensor,
	TouchSensor,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import {
	SortableContext,
	sortableKeyboardCoordinates,
	verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { QueueTape, TapeFace } from "~/components/playlist/QueueTape";
import { DeckKey } from "~/components/ui/DeckKey";
import { cn } from "~/lib/utils";
import type { YouTubePlaylistItem } from "~/lib/youtube";

const restrictToVerticalAxis: Modifier = ({ transform }) => ({
	...transform,
	x: 0,
});

/**
 * The rack of tapes: every video in the queue, reorderable by its grip.
 * Scrolls to the playing tape when it opens or changes.
 * @example <QueueList items={items} currentVideoId={id} canEdit hasMore={false} onSelectVideo={play} onEjectItem={eject} onDragEnd={move} onLoadMore={more} />
 */
export function QueueList({
	items,
	currentVideoId,
	canEdit,
	hasMore,
	onSelectVideo,
	onEjectItem,
	onDragEnd,
	onLoadMore,
}: {
	items: YouTubePlaylistItem[];
	currentVideoId: string | undefined;
	canEdit: boolean;
	hasMore: boolean | undefined;
	onSelectVideo: (videoId?: string) => void;
	onEjectItem: (item: YouTubePlaylistItem) => void;
	onDragEnd: (event: DragEndEvent) => void;
	onLoadMore: () => Promise<void>;
}) {
	const [activeItem, setActiveItem] = useState<YouTubePlaylistItem | null>(
		null,
	);
	const [isLoadingMore, setIsLoadingMore] = useState(false);
	const listRef = useRef<HTMLDivElement>(null);

	// Auto-scroll to the currently playing item
	useEffect(() => {
		if (!currentVideoId || !listRef.current) return;
		const el = listRef.current.querySelector(
			`[data-video-id="${currentVideoId}"]`,
		);
		el?.scrollIntoView({ block: "start" });
	}, [currentVideoId]);

	const sensors = useSensors(
		useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
		useSensor(TouchSensor, {
			activationConstraint: { delay: 300, tolerance: 10 },
		}),
		useSensor(KeyboardSensor, {
			coordinateGetter: sortableKeyboardCoordinates,
		}),
	);

	const handleDragStart = useCallback(
		(event: DragStartEvent) => {
			const item = items.find((i) => i.id === event.active.id);
			setActiveItem(item ?? null);
		},
		[items],
	);

	const handleDragEnd = useCallback(
		(event: DragEndEvent) => {
			setActiveItem(null);
			onDragEnd(event);
		},
		[onDragEnd],
	);

	const handleDragCancel = useCallback(() => setActiveItem(null), []);

	const handleLoadMore = useCallback(async () => {
		setIsLoadingMore(true);
		try {
			await onLoadMore();
		} finally {
			setIsLoadingMore(false);
		}
	}, [onLoadMore]);

	return (
		<div
			ref={listRef}
			className={cn("touch-drag-container", activeItem && "dragging")}
		>
			<DndContext
				sensors={sensors}
				collisionDetection={closestCenter}
				modifiers={[restrictToVerticalAxis]}
				onDragStart={handleDragStart}
				onDragEnd={handleDragEnd}
				onDragCancel={handleDragCancel}
			>
				<SortableContext
					items={items.map((item) => item.id)}
					strategy={verticalListSortingStrategy}
				>
					<ul className="space-y-1.5">
						{items.map((item) => (
							<QueueTape
								key={item.id}
								item={item}
								isCurrent={Boolean(
									currentVideoId && item.videoId === currentVideoId,
								)}
								canEdit={canEdit}
								onSelect={onSelectVideo}
								onEject={onEjectItem}
							/>
						))}
					</ul>
				</SortableContext>
				{/* Portal to body: vaul's drawer transform hijacks the overlay's
				    position:fixed containing block, flinging it off-screen */}
				{typeof document !== "undefined" &&
					createPortal(
						<DragOverlay dropAnimation={null}>
							{activeItem && (
								<div className="tape flex cursor-grabbing items-stretch shadow-xl">
									<div className="min-w-0 flex-1 p-1.5">
										<TapeFace item={activeItem} isCurrent={false} />
									</div>
									<div className="grid w-10 place-items-center">
										<span className="tape-grip" />
									</div>
								</div>
							)}
						</DragOverlay>,
						document.body,
					)}
			</DndContext>
			{hasMore && (
				<DeckKey
					label={isLoadingMore ? "Loading…" : "Load more"}
					onClick={handleLoadMore}
					disabled={isLoadingMore}
					className="my-4 w-full justify-center"
				/>
			)}
		</div>
	);
}
