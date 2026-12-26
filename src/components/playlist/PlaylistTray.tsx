"use client";

import { Library } from "lucide-react";
import Image from "next/image";
import { useAuth } from "~/components/auth/AuthContext";
import { DeckTray } from "~/components/playlist/DeckTray";
import { usePlaylist } from "~/components/playlist/PlaylistContext";
import { BUILTIN_PLAYLISTS } from "~/lib/builtinPlaylists";
import { useUserPlaylists } from "~/lib/queries";
import { cn } from "~/lib/utils";

const SORTED_BUILTINS = [...BUILTIN_PLAYLISTS].sort((a, b) =>
	a.title.localeCompare(b.title),
);

/**
 * The cassette bay: the playlist library inside a DeckTray door.
 * Picking a playlist shuts the door; so do Escape, the scrim and the
 * Playlists key.
 * @example <PlaylistTray open={open} onOpenChange={setOpen} onSelect={loadTape} />
 */
export function PlaylistTray({
	open,
	onOpenChange,
	onSelect,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSelect: (playlistId: string, title: string) => void;
}) {
	const auth = useAuth();
	const playlist = usePlaylist();
	const { data: userPlaylists } = useUserPlaylists();

	const handleSelect = (playlistId: string, title: string) => {
		onOpenChange(false);
		onSelect(playlistId, title);
	};

	const sortedUserPlaylists = [...(userPlaylists ?? [])].sort((a, b) =>
		a.title.localeCompare(b.title),
	);

	return (
		<DeckTray open={open} onOpenChange={onOpenChange} label="Playlists">
			{/* User playlists */}
			{auth.isAuthenticated && sortedUserPlaylists.length > 0 && (
				<section className="mb-2">
					<h2 className="mb-2 px-3 font-(family-name:--font-dot) text-[11px] uppercase tracking-[0.2em] text-[#a08f75]">
						Your Playlists
					</h2>
					<div className="space-y-1.5">
						{sortedUserPlaylists.map((p) => (
							<TrayRow
								key={p.id}
								title={p.title}
								thumbnailUrl={p.thumbnailUrl}
								subtitle={[`${p.itemCount ?? 0} videos`, p.privacyStatus]
									.filter(Boolean)
									.join(" · ")}
								isPlaying={playlist.playlistId === p.id}
								onClick={() => handleSelect(p.id, p.title)}
							/>
						))}
					</div>
				</section>
			)}

			{/* Separator */}
			<div className="flex items-center gap-4 py-3">
				<div className="h-px flex-1 bg-white/[0.06]" />
				<span className="font-(family-name:--font-dot) text-[11px] uppercase tracking-[0.2em] text-[#a08f75]">
					Recommended
				</span>
				<div className="h-px flex-1 bg-white/[0.06]" />
			</div>

			{/* Built-in playlists */}
			<div className="space-y-1.5">
				{SORTED_BUILTINS.map((p) => (
					<TrayRow
						key={p.id}
						title={p.title}
						thumbnailUrl={p.thumbnail}
						isPlaying={playlist.playlistId === p.id}
						onClick={() => handleSelect(p.id, p.title)}
					/>
				))}
			</div>
		</DeckTray>
	);
}

/** One cassette in the bay: cover, title, count. The one in the deck glows. */
function TrayRow({
	title,
	thumbnailUrl,
	subtitle,
	isPlaying,
	onClick,
}: {
	title: string;
	thumbnailUrl?: string | null;
	subtitle?: string;
	isPlaying: boolean;
	onClick: () => void;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			aria-current={isPlaying || undefined}
			className={cn(
				"tape flex w-full items-center gap-3 p-1.5 text-left",
				isPlaying && "deck-slot-live",
			)}
		>
			<div className="size-12 shrink-0 overflow-hidden rounded-[2px] bg-black/40">
				{thumbnailUrl ? (
					<Image
						src={thumbnailUrl}
						alt=""
						className="size-full object-cover brightness-80"
						width={96}
						height={96}
					/>
				) : (
					<div className="flex size-full items-center justify-center">
						<Library className="size-5 text-[#8a7961]" />
					</div>
				)}
			</div>
			<div className="min-w-0 flex-1 pr-2">
				<p
					className={cn(
						"truncate font-medium text-sm md:text-base",
						isPlaying ? "text-(--phosphor)" : "text-[#d8cbb4]",
					)}
				>
					{title}
				</p>
				{subtitle && (
					<p className="mt-0.5 truncate font-(family-name:--font-dot) text-[#a08f75] text-[11px] uppercase tracking-[0.08em]">
						{subtitle}
					</p>
				)}
			</div>
		</button>
	);
}
