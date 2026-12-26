"use client";

import { ListMusic, LogIn, LogOut, User, Volume2 } from "lucide-react";
import { signIn } from "next-auth/react";
import { useAuth } from "~/components/auth/AuthContext";
import { DeckTray } from "~/components/playlist/DeckTray";
import { useKeySounds } from "~/lib/keySound";
import { useUserPlaylists } from "~/lib/queries";
import { cn } from "~/lib/utils";

/**
 * The account bay: the signed-in user's card inside the same DeckTray door as
 * the playlists, above the playlist count, the key-sound switch and signing in
 * or out.
 * @example <AccountTray open={open} onOpenChange={setOpen} onShowPlaylists={openTray} />
 */
export function AccountTray({
	open,
	onOpenChange,
	onShowPlaylists,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onShowPlaylists: () => void;
}) {
	const auth = useAuth();
	const { data: userPlaylists } = useUserPlaylists();
	const { keySounds, toggleKeySounds } = useKeySounds();
	const playlistCount = userPlaylists?.length ?? 0;

	return (
		<DeckTray open={open} onOpenChange={onOpenChange} label="Account">
			{auth.isAuthenticated && (
				<div className="flex items-center gap-3 px-3 pt-1 pb-3">
					<div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-black/60 bg-black/40">
						{auth.user?.image ? (
							// biome-ignore lint/performance/noImgElement: external Google avatar URL
							<img
								src={auth.user.image}
								alt={auth.user.name || "User avatar"}
								className="h-full w-full object-cover"
							/>
						) : (
							<div className="flex h-full w-full items-center justify-center">
								<User className="h-5 w-5 text-muted-foreground" />
							</div>
						)}
					</div>
					<div className="min-w-0 flex-1">
						<p className="truncate text-sm font-medium text-[#d8cbb4] md:text-base">
							{auth.user?.name || "User"}
						</p>
						<p className="truncate text-xs text-[#8a7961] md:text-sm">
							{auth.user?.email || "No email"}
						</p>
					</div>
				</div>
			)}

			<div className="space-y-1">
				{playlistCount > 0 && (
					<TrayAction
						icon={<ListMusic />}
						label={`${playlistCount} ${playlistCount === 1 ? "playlist" : "playlists"}`}
						onClick={onShowPlaylists}
					/>
				)}
				<TrayAction
					icon={<Volume2 />}
					label="Key sounds"
					onClick={toggleKeySounds}
					isOn={keySounds}
				/>
				{auth.isAuthenticated ? (
					<TrayAction
						icon={<LogOut />}
						label="Sign out"
						onClick={() => auth.signOut()}
					/>
				) : (
					<TrayAction
						icon={<LogIn />}
						label="Sign in with Google"
						onClick={() => signIn("google")}
					/>
				)}
			</div>
		</DeckTray>
	);
}

/** One action row in the bay. With `isOn` it is a switch with an On/Off lamp. */
function TrayAction({
	icon,
	label,
	onClick,
	isOn,
}: {
	icon: React.ReactNode;
	label: string;
	onClick: () => void;
	isOn?: boolean;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			aria-pressed={isOn}
			className="flex min-h-11 w-full items-center gap-3 rounded-[3px] px-3 py-2 text-left transition-colors hover:bg-white/[0.04]"
		>
			<span className="text-[#8a7961] [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
			<span className="text-sm font-medium text-[#d8cbb4] md:text-base">
				{label}
			</span>
			{isOn !== undefined && (
				<span
					className={cn(
						"deck-ind ml-auto font-(family-name:--font-dot)",
						isOn && "deck-ind-lit",
					)}
				>
					{isOn ? "On" : "Off"}
				</span>
			)}
		</button>
	);
}
