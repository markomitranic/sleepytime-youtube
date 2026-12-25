import { AuroraBackground } from "~/app/AuroraBackground";
import { Player } from "~/components/playlist/Player";

export default function PlayerPage() {
	return (
		<main className="h-dvh flex lg:items-center justify-center pt-[env(safe-area-inset-top)] overflow-hidden">
			<AuroraBackground />
			{/* Cap = 12.9" iPad Pro landscape (1366x1024 logical px): fills that screen, never grows past it */}
			<div className="h-full max-h-[1024px] w-full max-w-[1366px]">
				<Player />
			</div>
		</main>
	);
}
