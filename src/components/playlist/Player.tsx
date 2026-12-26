"use client";

import type { DragEndEvent } from "@dnd-kit/core";
import { Moon, Play, SkipForward, TimerReset } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { preconnect } from "react-dom";
import { AccountTray } from "~/components/auth/AccountTray";
import { useAuth } from "~/components/auth/AuthContext";
import { HomeScreenMenu } from "~/components/home/HomeScreenMenu";
import { BedsideClock } from "~/components/playlist/BedsideClock";
import { Cabinet, SpeakerGrilles } from "~/components/playlist/Cabinet";
import { Cassette } from "~/components/playlist/Cassette";
import { Deck, type DeckPrompt } from "~/components/playlist/Deck";
import { LockScreen } from "~/components/playlist/LockScreen";
import { usePlayer } from "~/components/playlist/PlayerContext";
import { usePlaylist } from "~/components/playlist/PlaylistContext";
import { PlaylistTray } from "~/components/playlist/PlaylistTray";
import { QueueDrawer } from "~/components/playlist/QueueDrawer";
import { ScreenCurtain } from "~/components/playlist/ScreenCurtain";
import { SleepTray } from "~/components/playlist/SleepTray";
import { useYouTubePlayer } from "~/components/playlist/useYouTubePlayer";
import {
	useKeepAwake,
	useSleepyActions,
	useSleepyFadeout,
	WakeShield,
} from "~/components/SleepyFadeoutContext";
import { notify } from "~/lib/deckNotice";
import { useKeyClicks } from "~/lib/keySound";
import { useUserPlaylists } from "~/lib/queries";
import { cn } from "~/lib/utils";
import { clearSavedProgress } from "~/lib/videoProgress";
import type { YouTubePlaylistItem } from "~/lib/youtube";

const PROLONG_MINUTES = 15;

/**
 * The whole machine: screen, speaker grilles, deck, trays and tape rack in one
 * cabinet. Nothing floats over it: questions are asked on the deck's LCD and
 * answered with its keys.
 *
 * `screenLive` gates the embed — while false (mid-fold), the YouTube player
 * gets no video so nothing loads or plays behind the folding page; the tape
 * threads only once the fold has seated.
 * @example <Player /> // /player direct load, screen live immediately
 */
export function Player({ screenLive = true }: { screenLive?: boolean }) {
	preconnect("https://i.ytimg.com");

	const playlist = usePlaylist();
	const player = usePlayer();
	const auth = useAuth();
	const { data: userPlaylists } = useUserPlaylists();
	const canEdit = Boolean(
		auth.isAuthenticated &&
			playlist.playlistId &&
			(userPlaylists?.some((p) => p.id === playlist.playlistId) ?? false),
	);
	const currentVideoId = playlist.currentVideoId;
	// "Sleepy yet?": asked by the Next key, as a video is ending, or once it ended
	const [asking, setAsking] = useState<"next" | "ending" | "ended" | null>(
		null,
	);
	const [saidGoodnight, setSaidGoodnight] = useState(false);
	const [insertedTape, setInsertedTape] = useState<string | null>(null);
	const [ejectedIds, setEjectedIds] = useState<string[]>([]);
	const { isFadedOut } = useSleepyFadeout();
	const { fadeOut } = useSleepyActions();
	// The clamshell: while true the lock screen swallows all input
	const [locked, setLocked] = useState(false);
	// One tray at a time: opening any panel closes the others
	const [openPanel, setOpenPanel] = useState<
		"queue" | "playlists" | "account" | "sleep" | null
	>(null);

	const playlistIdRef = useRef(playlist.playlistId);
	playlistIdRef.current = playlist.playlistId;

	const isBedtime = Boolean(playlist.sleepTimer.expired);
	const isScreenDark = isBedtime || asking === "ended";
	const isResting = isScreenDark || saidGoodnight;
	const items = playlist.items.filter((item) => !ejectedIds.includes(item.id));

	useKeyClicks();
	useKeepAwake(openPanel !== null);
	useKeepAwake(Boolean(currentVideoId) && !player.isPlaying && !isResting);

	// Playing again ends the night, and any question about the last video
	const { dismissSleepExpiry } = playlist;
	useEffect(() => {
		if (!player.isPlaying) return;
		setSaidGoodnight(false);
		setAsking((asked) => (asked === "ended" ? null : asked));
		dismissSleepExpiry();
	}, [player.isPlaying, dismissSleepExpiry]);

	// Another video takes every question about the last one off the table
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs per video
	useEffect(() => {
		setAsking(null);
		dismissSleepExpiry();
	}, [currentVideoId, dismissSleepExpiry]);

	/** The video after this one, or undefined when it is the only one. */
	function getNextVideoId(fromVideoId: string | undefined) {
		const available = items.filter((item) => item.videoId);
		const index = available.findIndex((item) => item.videoId === fromVideoId);
		if (!fromVideoId || index === -1) return undefined;
		const nextVideoId = available[(index + 1) % available.length]?.videoId;
		return nextVideoId === fromVideoId ? undefined : nextVideoId;
	}

	/** Moves on from the current video, or replays it when it is the only one. */
	function advance(remove: (item: YouTubePlaylistItem) => void) {
		const nextVideoId = getNextVideoId(currentVideoId);
		if (!nextVideoId) {
			playerInstanceRef.current?.seekTo(0, true);
			playerInstanceRef.current?.playVideo();
			return;
		}

		const finished = items.find((item) => item.videoId === currentVideoId);
		if (canEdit && finished) remove(finished);
		playlist.setCurrentVideoId(nextVideoId);
	}

	async function removeItem(item: YouTubePlaylistItem) {
		if (!playlist.playlistId) return;
		try {
			await playlist.deleteMutation.mutateAsync({
				playlistId: playlist.playlistId,
				playlistItemId: item.id,
			});
			if (item.videoId) clearSavedProgress(item.videoId);
		} catch {
			notify({ message: "Couldn't remove the video" });
		}
	}

	function handleAutoAdvance() {
		if (!playlist.sleepTimer.untilVideoEnd) return advance(removeItem);
		player.setIsPlaying(false);
		playlist.triggerSleep();
	}

	const { playerRef, playerInstanceRef, cueNext } = useYouTubePlayer({
		currentVideoId: screenLive ? currentVideoId : undefined,
		sleepTimerIsActive: playlist.sleepTimer.isActive,
		onEndingChange: (isEnding) =>
			setAsking((asked) => {
				if (isEnding) return asked === "ended" ? asked : "ending";
				return asked === "ending" ? null : asked;
			}),
		onVideoEnded: () => setAsking("ended"),
		onAutoAdvance: handleAutoAdvance,
		player,
	});

	const handlePlayPause = useCallback(() => {
		if (!playerInstanceRef.current) return;
		if (player.isPlaying) {
			playerInstanceRef.current.pauseVideo();
			player.setIsPlaying(false);
		} else {
			playerInstanceRef.current.playVideo();
			player.setIsPlaying(true);
		}
	}, [player, playerInstanceRef]);

	function handleSelectVideo(videoId?: string) {
		const previousVideoId = currentVideoId;
		if (!videoId) {
			notify({ message: "This video is private or removed" });
			return;
		}
		if (previousVideoId === videoId) return;

		cueNext();
		playlist.setCurrentVideoId(videoId);
		if (!previousVideoId) return;

		notify({
			message: "Switched video",
			action: {
				label: "Undo",
				onPress: () => {
					cueNext();
					playlist.setCurrentVideoId(previousVideoId);
				},
			},
		});
	}

	function handleLoadTape(playlistId: string, title: string) {
		setInsertedTape(title);
		void playlist.loadByPlaylistId(playlistId);
	}

	/** Hides the tape at once, and removes it once Undo is off the glass. */
	function handleEject(item: YouTubePlaylistItem) {
		const wasPlaying = item.videoId === currentVideoId;
		const nextVideoId = getNextVideoId(item.videoId);
		const putBack = () =>
			setEjectedIds((ids) => ids.filter((id) => id !== item.id));

		setEjectedIds((ids) => [...ids, item.id]);
		if (wasPlaying && nextVideoId) playlist.setCurrentVideoId(nextVideoId);

		notify({
			message: "Tape ejected",
			action: {
				label: "Undo",
				onPress: () => {
					putBack();
					const isSameTape = playlistIdRef.current === playlist.playlistId;
					if (wasPlaying && isSameTape)
						playlist.setCurrentVideoId(item.videoId);
				},
			},
			onExpire: () => void removeItem(item).finally(putBack),
		});
	}

	function handleGoodnight() {
		playerInstanceRef.current?.pauseVideo();
		player.setIsPlaying(false);
		playlist.dismissSleepExpiry();
		setAsking(null);
		setSaidGoodnight(true);
		fadeOut();
	}

	function handleProlong() {
		if (playlist.sleepTimer.untilVideoEnd) advance(removeItem);
		playlist.setSleepTimer(PROLONG_MINUTES);
	}

	function handleDragEnd({ active, over }: DragEndEvent) {
		if (!over || active.id === over.id) return;

		const available = playlist.items.filter((item) => item.videoId);
		const movedItem = available.find((item) => item.id === active.id);
		const position = available.findIndex((item) => item.id === over.id);
		if (!movedItem?.videoId || position === -1) return;

		playlist.reorderMutation.mutate(
			{ playlistItemId: movedItem.id, videoId: movedItem.videoId, position },
			{ onError: () => notify({ message: "Couldn't move the video" }) },
		);
	}

	// Handle pause/play based on isPaused state (sleep timer expiry)
	useEffect(() => {
		if (!playerInstanceRef.current) return;
		if (playlist.isPaused) {
			playerInstanceRef.current.pauseVideo();
		} else if (playerInstanceRef.current.getPlayerState?.() === 2) {
			playerInstanceRef.current.playVideo();
		}
	}, [playlist.isPaused, playerInstanceRef]);

	const goodnight = {
		label: "Goodnight",
		icon: <Moon />,
		onPress: handleGoodnight,
	};
	const bedtimePrompt: DeckPrompt = {
		message: "Time for bed",
		detail: "Sweet dreams",
		accept: {
			label: `${PROLONG_MINUTES} more minutes`,
			icon: <TimerReset />,
			onPress: handleProlong,
		},
		decline: goodnight,
	};
	const sleepyPrompt: DeckPrompt = {
		message: "Sleepy yet?",
		detail: "This is a good place to stop",
		accept: {
			label: canEdit ? "Remove & play next" : "Play next",
			icon: <SkipForward />,
			onPress: () => {
				advance(handleEject);
				setAsking(null);
			},
		},
		decline:
			asking === "next"
				? {
						label: "Keep watching",
						icon: <Play />,
						onPress: () => setAsking(null),
					}
				: goodnight,
	};
	const askedPrompt = asking ? sleepyPrompt : null;

	return (
		<>
			{/* One unified layout: huge video on top, the deck below, nothing scrolls */}
			<div className="relative isolate flex h-full flex-col pt-[env(safe-area-inset-top)]">
				<Cabinet />
				{/* Video maximizes 16:9 within the free space above the deck.
				    [container-type:size] lets the frame width derive from the free
				    height (100cqh * 16/9), capped at full width — keeps a true 16:9
				    box at max size in both orientations. */}
				<div className="relative flex min-h-0 flex-1 items-start justify-center px-2.5 pt-2.5 [container-type:size]">
					<SpeakerGrilles />
					{/* Mid-fold the glass is a clear window: the folding page behind
					    the cabinet stays visible through the bezel */}
					<div
						data-player-screen
						className={cn(
							"screen-bezel relative isolate aspect-video w-[min(100%,177.78cqh)] overflow-hidden",
							screenLive && "bg-black",
						)}
					>
						{/* YT replaces the inner div with its iframe — this wrapper keeps
						    the DOM React owns stable around that foreign swap */}
						<div className={cn("absolute inset-0", !screenLive && "invisible")}>
							<div
								ref={playerRef}
								id="youtube-player"
								className="h-full w-full"
								// @ts-expect-error - iOS PWA properties
								style={{ WebkitPlaysInline: true, playsInline: true }}
								playsInline={true}
							/>
						</div>
						{/* No tape in: the screen is the menu channel (or a loading card) */}
						{screenLive &&
							!currentVideoId &&
							(playlist.isLoading ? (
								<ScreenLoading />
							) : (
								<HomeScreenMenu onSelectPlaylist={handleLoadTape} />
							))}
						{isScreenDark && <div className="absolute inset-0 z-10 bg-black" />}
						{currentVideoId && !isScreenDark ? (
							<ScreenCurtain
								isPlaying={player.isPlaying}
								onPlayPause={handlePlayPause}
								isClear={openPanel !== null}
							/>
						) : (
							<WakeShield />
						)}
					</div>
				</div>

				{/* Deck bay: the cassette tray rises out of the chassis top edge,
				    its lower lip hidden behind the deck (which stacks above it) */}
				<div className="relative">
					<PlaylistTray
						open={openPanel === "playlists"}
						onOpenChange={(o) => setOpenPanel(o ? "playlists" : null)}
						onSelect={handleLoadTape}
					/>
					<AccountTray
						open={openPanel === "account"}
						onOpenChange={(o) => setOpenPanel(o ? "account" : null)}
						onShowPlaylists={() => setOpenPanel("playlists")}
					/>
					<SleepTray
						open={openPanel === "sleep"}
						onOpenChange={(o) => setOpenPanel(o ? "sleep" : null)}
					/>
					{insertedTape && (
						<Cassette
							title={insertedTape}
							onInserted={() => setInsertedTape(null)}
						/>
					)}
					<div className="relative z-30">
						<Deck
							prompt={isBedtime ? bedtimePrompt : askedPrompt}
							currentVideoId={currentVideoId}
							isPlaying={player.isPlaying}
							onPlayPause={handlePlayPause}
							onNext={() => setAsking("next")}
							onOpenQueue={() => setOpenPanel("queue")}
							onOpenPlaylists={() =>
								setOpenPanel((p) => (p === "playlists" ? null : "playlists"))
							}
							onOpenAccount={() =>
								setOpenPanel((p) => (p === "account" ? null : "account"))
							}
							playlistsOpen={openPanel === "playlists"}
							onOpenSleep={() =>
								setOpenPanel((p) => (p === "sleep" ? null : "sleep"))
							}
							onLock={() => {
								setOpenPanel(null);
								setLocked(true);
							}}
						/>
						<WakeShield />
					</div>
					{/* Child lock: clamshell sized to this deck bay, plus its
					    viewport-wide input blanket (video stays visible) */}
					<LockScreen open={locked} onUnlock={() => setLocked(false)} />
				</div>
			</div>

			<QueueDrawer
				open={openPanel === "queue"}
				onOpenChange={(o) => setOpenPanel(o ? "queue" : null)}
				items={items}
				currentVideoId={currentVideoId}
				canEdit={canEdit}
				hasMore={playlist.hasMore}
				snippet={playlist.snippet}
				isRefreshing={playlist.isRefreshing}
				onSelectVideo={handleSelectVideo}
				onEjectItem={handleEject}
				onDragEnd={handleDragEnd}
				onLoadMore={playlist.loadMoreItems}
				onRefresh={playlist.refresh}
			/>

			{isResting && isFadedOut && <BedsideClock />}
		</>
	);
}

/** Dot-matrix loading card on the screen glass while a playlist tunes in. */
function ScreenLoading() {
	return (
		<div className="absolute inset-0 z-10 grid place-items-center bg-black">
			<p className="phos-text animate-pulse font-(family-name:--font-dot) text-sm uppercase tracking-[0.35em]">
				Loading
			</p>
		</div>
	);
}
