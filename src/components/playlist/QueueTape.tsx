"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useRef, useState } from "react";
import { usePlaybackProgress } from "~/components/playlist/PlayerContext";
import { VideoThumbnail } from "~/components/playlist/VideoThumbnail";
import { EjectIcon } from "~/components/ui/EjectIcon";
import { formatDuration } from "~/lib/formatTime";
import { cn } from "~/lib/utils";
import type { YouTubePlaylistItem } from "~/lib/youtube";

const SWIPE_START_PX = 10;
const EJECT_AT = 0.35;

/**
 * One video in the queue, as a tape in its slot.
 *
 * Tap plays it. When `canEdit`, swiping it left ejects it, dragging the ribbed
 * grip moves it, and pointer devices also get an eject key on hover.
 * @example <QueueTape item={item} isCurrent canEdit onSelect={play} onEject={remove} />
 */
export function QueueTape({
	item,
	isCurrent,
	canEdit,
	onSelect,
	onEject,
}: {
	item: YouTubePlaylistItem;
	isCurrent: boolean;
	canEdit: boolean;
	onSelect: (videoId?: string) => void;
	onEject: (item: YouTubePlaylistItem) => void;
}) {
	const canMove = canEdit && Boolean(item.videoId);
	const sortable = useSortable({ id: item.id, disabled: !canMove });
	const swipe = useSwipeLeft(canMove, () => onEject(item));

	return (
		<li
			ref={sortable.setNodeRef}
			data-video-id={item.videoId}
			className={cn(
				"group relative scroll-mt-1 select-none",
				sortable.isDragging && "opacity-0",
			)}
			style={{
				transform: CSS.Translate.toString(sortable.transform),
				transition: sortable.transition,
			}}
		>
			{swipe.offset < 0 && (
				<span className="absolute inset-0 flex items-center justify-end gap-2 pr-5 font-(family-name:--font-dot) text-(--lamp) text-xs uppercase tracking-[0.12em]">
					<EjectIcon className="size-4" />
					Eject
				</span>
			)}
			<div
				className={cn(
					"tape flex items-stretch",
					isCurrent && "deck-slot-live",
					swipe.offset === 0 && "transition-transform duration-200",
				)}
				style={{ transform: `translateX(${swipe.offset}px)` }}
			>
				<button
					type="button"
					aria-current={isCurrent || undefined}
					onClick={() => {
						if (!swipe.consumeClick()) onSelect(item.videoId);
					}}
					{...swipe.handlers}
					className="min-w-0 flex-1 cursor-pointer touch-pan-y p-1.5 text-left"
				>
					<TapeFace item={item} isCurrent={isCurrent} />
				</button>
				{canMove && (
					<>
						<button
							type="button"
							aria-label="Eject from playlist"
							onClick={() => onEject(item)}
							className="grid w-10 shrink-0 place-items-center text-[#8a7961] opacity-0 transition-opacity hover:text-(--lamp) focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:sr-only"
						>
							<EjectIcon className="size-4" />
						</button>
						<button
							type="button"
							ref={sortable.setActivatorNodeRef}
							aria-label="Drag to reorder"
							className="touch-drag-handle grid w-10 shrink-0 cursor-grab place-items-center active:cursor-grabbing"
							{...sortable.attributes}
							{...sortable.listeners}
						>
							<span aria-hidden className="tape-grip" />
						</button>
					</>
				)}
			</div>
		</li>
	);
}

/**
 * What is printed on a tape: thumbnail, title, length and channel.
 * @example <TapeFace item={item} isCurrent={false} />
 */
export function TapeFace({
	item,
	isCurrent,
}: {
	item: YouTubePlaylistItem;
	isCurrent: boolean;
}) {
	return (
		<span className="flex items-center gap-3">
			<VideoThumbnail item={item} />
			<span className="min-w-0 flex-1">
				<span
					className={cn(
						"line-clamp-2 font-medium text-sm leading-tight md:text-base md:leading-tight",
						isCurrent ? "text-(--phosphor)" : "text-[#d8cbb4]",
					)}
				>
					{item.title}
				</span>
				<span className="mt-1 block truncate font-(family-name:--font-dot) text-[#a08f75] text-[11px] uppercase tracking-[0.08em]">
					{isCurrent ? (
						<TimeLeft />
					) : (
						[
							item.durationSeconds && formatDuration(item.durationSeconds),
							item.channelTitle,
						]
							.filter(Boolean)
							.join(" · ")
					)}
				</span>
			</span>
		</span>
	);
}

function TimeLeft() {
	const { currentTime, duration } = usePlaybackProgress();
	return `▶ ${formatDuration(Math.max(0, Math.floor(duration - currentTime)))} left`;
}

/**
 * Follows a pointer to the left and fires past a third of the row's width.
 * Vertical pans stay with the browser, through `touch-pan-y` on the element.
 */
function useSwipeLeft(enabled: boolean, onSwiped: () => void) {
	const startXRef = useRef<number | null>(null);
	const didSwipeRef = useRef(false);
	const [offset, setOffset] = useState(0);

	function reset() {
		startXRef.current = null;
		setOffset(0);
	}

	return {
		offset,
		/** True once after a swipe, whose release also counts as a click. */
		consumeClick() {
			const didSwipe = didSwipeRef.current;
			didSwipeRef.current = false;
			return didSwipe;
		},
		handlers: {
			onPointerDown(e: React.PointerEvent<HTMLElement>) {
				didSwipeRef.current = false;
				if (enabled) startXRef.current = e.clientX;
			},
			onPointerMove(e: React.PointerEvent<HTMLElement>) {
				if (startXRef.current === null) return;
				if (e.buttons === 0) return reset();
				const dx = Math.min(0, e.clientX - startXRef.current);
				if (!didSwipeRef.current && dx > -SWIPE_START_PX) return;
				if (!didSwipeRef.current)
					e.currentTarget.setPointerCapture(e.pointerId);
				didSwipeRef.current = true;
				setOffset(dx);
			},
			onPointerUp(e: React.PointerEvent<HTMLElement>) {
				const isFarEnough = -offset > e.currentTarget.offsetWidth * EJECT_AT;
				reset();
				if (isFarEnough) onSwiped();
			},
			onPointerCancel: reset,
		},
	};
}
