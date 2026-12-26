import { AuroraBackground } from "~/app/AuroraBackground";
import { Player } from "~/components/playlist/Player";

export default function PlayerPage() {
	return (
		<main className="h-dvh flex lg:items-center justify-center overflow-hidden">
			<AuroraBackground className="max-[1366px]:hidden" />
			{/* Cap = 12.9" iPad Pro landscape (1366x1024 logical px): fills that screen, never grows past it */}
			<div className="h-full w-full max-w-[1366px] landscape:max-h-[1024px]">
				<Player />
			</div>
		</main>
	);
}
