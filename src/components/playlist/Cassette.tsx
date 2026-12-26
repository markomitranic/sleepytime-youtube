/**
 * A cassette pushed down into the deck's top edge, once per mount.
 *
 * Render it inside the deck's `relative` wrapper, below the deck in z-order,
 * so the chassis swallows it on the way in.
 * @example {tape && <Cassette key={tape} title="Bob Ross" onInserted={clear} />}
 */
export function Cassette({
	title,
	onInserted,
}: {
	title: string;
	onInserted: () => void;
}) {
	return (
		<div
			aria-hidden
			onAnimationEnd={onInserted}
			className="cassette-insert pointer-events-none absolute inset-x-0 bottom-[calc(100%-1rem)] z-20 mx-auto w-56"
		>
			<div className="cassette relative h-34 p-3">
				<div className="flex h-full flex-col rounded-[3px] bg-[#cdbf9f] p-2 shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)]">
					<p className="truncate border-[#8d5a35] border-b-2 pb-1 font-(family-name:--font-dot) text-[#33261a] text-[11px] uppercase tracking-[0.06em]">
						{title}
					</p>
					<div className="mx-auto mt-3 flex h-9 w-32 items-center justify-between rounded-[3px] bg-[#1a1510] px-2 shadow-[inset_0_2px_5px_rgba(0,0,0,0.9)]">
						<span className="cassette-reel" />
						<span className="cassette-reel" />
					</div>
				</div>
			</div>
		</div>
	);
}
