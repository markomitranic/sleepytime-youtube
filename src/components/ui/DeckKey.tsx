import { cn } from "~/lib/utils";

/**
 * One faceted key cap: an icon and an engraved all-caps legend.
 * `active` lights the legend amber, a status lamp on the hardware.
 * @example <DeckKey label="Next" onClick={next} icon={<SkipForward />} />
 */
export function DeckKey({
	label,
	onClick,
	icon,
	ariaLabel,
	active = false,
	disabled = false,
	className,
}: {
	label: string;
	onClick?: () => void;
	icon?: React.ReactNode;
	ariaLabel?: string;
	active?: boolean;
	disabled?: boolean;
	className?: string;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			disabled={disabled}
			aria-label={ariaLabel}
			className={cn(
				"deck-key flex min-h-11 items-center gap-2 whitespace-nowrap px-3 text-[10px] font-semibold uppercase tracking-[0.16em] disabled:opacity-40",
				active && "text-(--lamp)",
				className,
			)}
		>
			{icon && (
				<span className="shrink-0 drop-shadow-[0_1px_0_rgba(0,0,0,0.7)] [&>svg]:size-4">
					{icon}
				</span>
			)}
			{label}
		</button>
	);
}
