import {
	useInfiniteQuery,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { useAuth } from "~/components/auth/AuthContext";
import { filterNotEmpty } from "~/lib/filterNotEmpty";
import type {
	VideoRating,
	YouTubePlaylistItem,
	YouTubeUserPlaylist,
} from "~/lib/youtube";
import {
	deletePlaylistItem,
	fetchPlaylistItems,
	fetchPlaylistSnippet,
	fetchUserPlaylists,
	fetchVideoDurations,
	getVideoRating,
	rateVideo,
	updatePlaylistItemPosition,
} from "~/lib/youtube";

/** The most YouTube returns per call, so long queues load in the fewest trips. */
export const PLAYLIST_PAGE_SIZE = 50;
/** Mutations under this key light the global "Saving…" pill. */
export const EDIT_PLAYLIST_KEY = ["edit-playlist"];

export function usePlaylistSnippet(playlistId: string | undefined) {
	const auth = useAuth();
	return useQuery({
		queryKey: ["playlistSnippet", playlistId],
		queryFn: async ({ signal }) => {
			if (!playlistId) return null;
			return fetchPlaylistSnippet({
				apiKey: process.env.NEXT_PUBLIC_YOUTUBE_API_KEY,
				accessToken: auth.accessToken,
				playlistId,
				signal,
				refreshToken: auth.getTokenSilently,
			});
		},
		enabled: Boolean(playlistId) && auth.isReady,
	});
}

type PlaylistItemsPage = {
	items: YouTubePlaylistItem[];
	nextPageToken?: string;
};

export function usePlaylistItems(playlistId: string | undefined) {
	const auth = useAuth();
	return useInfiniteQuery<
		PlaylistItemsPage,
		Error,
		{ pages: PlaylistItemsPage[] },
		string[],
		string | undefined
	>({
		queryKey: ["playlistItems", playlistId ?? ""],
		queryFn: async ({ pageParam, signal }) => {
			if (!playlistId) return { items: [], nextPageToken: undefined };
			const res = await fetchPlaylistItems({
				apiKey: process.env.NEXT_PUBLIC_YOUTUBE_API_KEY,
				accessToken: auth.accessToken,
				playlistId,
				maxResults: PLAYLIST_PAGE_SIZE,
				pageToken: pageParam,
				signal,
				refreshToken: auth.getTokenSilently,
			});

			// Enrich with durations
			const videoIds = res.items.map((i) => i.videoId).filter(filterNotEmpty);
			if (videoIds.length) {
				try {
					const durations = await fetchVideoDurations({
						apiKey: process.env.NEXT_PUBLIC_YOUTUBE_API_KEY,
						accessToken: auth.accessToken,
						videoIds,
						refreshToken: auth.getTokenSilently,
					});
					for (const item of res.items) {
						if (item.videoId && durations.has(item.videoId)) {
							item.durationSeconds = durations.get(item.videoId);
						}
					}
				} catch (e) {
					console.warn("Failed to fetch video durations", e);
				}
			}

			return res;
		},
		initialPageParam: undefined,
		getNextPageParam: (lastPage) => lastPage.nextPageToken,
		enabled: Boolean(playlistId) && auth.isReady,
	});
}

type PlaylistItemRef = { playlistId: string; playlistItemId: string };

/**
 * Removes an item from a playlist, optimistically.
 * The playlist travels with each call, since an undoable delete may only be
 * sent after another playlist was loaded.
 * @example useDeletePlaylistItem().mutate({ playlistId, playlistItemId });
 */
export function useDeletePlaylistItem() {
	const auth = useAuth();
	const queryClient = useQueryClient();

	return useMutation({
		mutationKey: EDIT_PLAYLIST_KEY,
		mutationFn: async ({ playlistItemId }: PlaylistItemRef) => {
			if (!auth.accessToken) throw new Error("Not authenticated");
			await deletePlaylistItem({
				accessToken: auth.accessToken,
				playlistItemId,
				refreshToken: auth.getTokenSilently,
			});
		},
		onMutate: async ({ playlistId, playlistItemId }) => {
			await queryClient.cancelQueries({
				queryKey: ["playlistItems", playlistId],
			});
			const prev = queryClient.getQueryData<{
				pages: PlaylistItemsPage[];
				pageParams: (string | undefined)[];
			}>(["playlistItems", playlistId]);

			if (prev) {
				queryClient.setQueryData(["playlistItems", playlistId], {
					...prev,
					pages: prev.pages.map((page) => ({
						...page,
						items: page.items.filter((i) => i.id !== playlistItemId),
					})),
				});
			}

			return { prev };
		},
		onError: (_err, { playlistId }, context) => {
			if (context?.prev) {
				queryClient.setQueryData(["playlistItems", playlistId], context.prev);
			}
		},
		onSettled: (_data, _err, { playlistId }) => {
			// YouTube API needs time to propagate deletes
			setTimeout(() => {
				queryClient.invalidateQueries({
					queryKey: ["playlistItems", playlistId],
				});
				queryClient.invalidateQueries({
					queryKey: ["playlistSnippet", playlistId],
				});
			}, 900);
		},
	});
}

/**
 * Shared query for the signed-in user's own playlists.
 * Previously duplicated inline in AccountDrawer, Player, and the playlists page.
 */
export function useUserPlaylists() {
	const auth = useAuth();
	return useQuery<YouTubeUserPlaylist[]>({
		queryKey: ["userPlaylists", auth.accessToken ?? ""],
		queryFn: async () => {
			if (!auth.isAuthenticated || !auth.accessToken) return [];
			try {
				return await fetchUserPlaylists({
					accessToken: auth.accessToken,
					refreshToken: auth.getTokenSilently,
				});
			} catch {
				return [];
			}
		},
		enabled: Boolean(auth.isAuthenticated && auth.accessToken),
		staleTime: 1000 * 60,
	});
}

export function useReorderPlaylistItem(playlistId: string | undefined) {
	const auth = useAuth();
	const queryClient = useQueryClient();

	return useMutation({
		mutationKey: EDIT_PLAYLIST_KEY,
		mutationFn: async ({
			playlistItemId,
			videoId,
			position,
		}: {
			playlistItemId: string;
			videoId: string;
			position: number;
		}) => {
			if (!auth.accessToken || !playlistId)
				throw new Error("Not authenticated or no playlist");
			await updatePlaylistItemPosition({
				accessToken: auth.accessToken,
				playlistItemId,
				playlistId,
				videoId,
				position,
				refreshToken: auth.getTokenSilently,
			});
		},
		onMutate: async ({ playlistItemId, position }) => {
			await queryClient.cancelQueries({
				queryKey: ["playlistItems", playlistId ?? ""],
			});
			const prev = queryClient.getQueryData<{
				pages: PlaylistItemsPage[];
				pageParams: (string | undefined)[];
			}>(["playlistItems", playlistId ?? ""]);

			if (prev) {
				// Flatten, reorder, then redistribute into pages
				const allItems = prev.pages.flatMap((p) => p.items);
				const oldIndex = allItems.findIndex((i) => i.id === playlistItemId);
				if (oldIndex !== -1) {
					const [moved] = allItems.splice(oldIndex, 1);
					if (moved) {
						allItems.splice(Math.min(position, allItems.length), 0, moved);
					}
				}

				// Redistribute back into pages preserving page structure
				let offset = 0;
				const newPages = prev.pages.map((page) => {
					const count = page.items.length;
					const items = allItems.slice(offset, offset + count);
					offset += count;
					return { ...page, items };
				});

				queryClient.setQueryData(["playlistItems", playlistId ?? ""], {
					...prev,
					pages: newPages,
				});
			}

			return { prev };
		},
		onError: (_err, _vars, context) => {
			if (context?.prev) {
				queryClient.setQueryData(
					["playlistItems", playlistId ?? ""],
					context.prev,
				);
			}
		},
		onSettled: () => {
			// YouTube API needs more time to propagate reorders
			setTimeout(() => {
				queryClient.invalidateQueries({
					queryKey: ["playlistItems", playlistId ?? ""],
				});
			}, 2000);
		},
	});
}

/**
 * Fetches the signed-in user's like/dislike rating for a video.
 *
 * Only enabled when authenticated and a videoId is provided, since the
 * rating endpoint requires an OAuth token and is meaningless without a video.
 * @example const { data: rating } = useVideoRating(videoId); // "like" | "dislike" | "none" | undefined
 */
export function useVideoRating(videoId: string | null) {
	const auth = useAuth();
	return useQuery<VideoRating>({
		queryKey: ["videoRating", videoId],
		queryFn: async () => {
			if (!videoId || !auth.accessToken) return "none";
			return getVideoRating({
				accessToken: auth.accessToken,
				videoId,
				refreshToken: auth.getTokenSilently,
			});
		},
		enabled: Boolean(auth.isAuthenticated && auth.accessToken && videoId),
	});
}

/**
 * Toggles a video's rating (like/none) with an optimistic cache update.
 *
 * Rolls back the ["videoRating", videoId] cache entry on error; the caller
 * is responsible for surfacing the error (e.g. via toast), matching the
 * pattern used by the other mutations in this file.
 * @example useRateVideo().mutate({ videoId, rating: "like" });
 */
export function useRateVideo() {
	const auth = useAuth();
	const queryClient = useQueryClient();

	return useMutation<
		void,
		Error,
		{ videoId: string; rating: "like" | "none" },
		{ prev?: VideoRating; videoId: string }
	>({
		mutationFn: async ({ videoId, rating }) => {
			if (!auth.accessToken) throw new Error("Not authenticated");
			await rateVideo({
				accessToken: auth.accessToken,
				videoId,
				rating,
				refreshToken: auth.getTokenSilently,
			});
		},
		onMutate: async ({ videoId, rating }) => {
			const key = ["videoRating", videoId];
			await queryClient.cancelQueries({ queryKey: key });
			const prev = queryClient.getQueryData<VideoRating>(key);
			queryClient.setQueryData<VideoRating>(key, rating);
			return { prev, videoId };
		},
		onError: (_err, _vars, context) => {
			if (!context) return;
			const key = ["videoRating", context.videoId];
			if (context.prev !== undefined) {
				// setQueryData is a no-op when passed `undefined`, so if there was
				// no cached value yet, invalidate instead to force a refetch and
				// clear the stuck optimistic value.
				queryClient.setQueryData(key, context.prev);
			} else {
				queryClient.invalidateQueries({ queryKey: key });
			}
		},
	});
}
