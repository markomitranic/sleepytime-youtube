import { getSavedProgress } from "~/lib/videoProgress";
import type { YouTubePlaylistItem } from "~/lib/youtube";

/** A video's thumbnail, with an amber strip for how far it was watched. */
export function VideoThumbnail({ item }: { item: YouTubePlaylistItem }) {
	const savedTime = item.videoId ? getSavedProgress(item.videoId) : null;
	const watched =
		savedTime && item.durationSeconds
			? Math.min(savedTime / item.durationSeconds, 1)
			: 0;

	return (
		<span className="relative block h-15 w-26 shrink-0 overflow-hidden rounded-[2px] bg-black">
			{item.thumbnailUrl && (
				// biome-ignore lint/performance/noImgElement: external URL
				<img
					src={item.thumbnailUrl}
					alt=""
					loading="lazy"
					decoding="async"
					className="size-full object-cover brightness-80"
				/>
			)}
			{watched > 0 && (
				<span className="absolute inset-x-0 bottom-0 h-[3px] bg-black/60">
					<span
						className="block h-full bg-(--lamp)"
						style={{ width: `${watched * 100}%` }}
					/>
				</span>
			)}
		</span>
	);
}
