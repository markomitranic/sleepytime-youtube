/**
 * Eject glyph (lucide has none), stroke-styled to match lucide.
 * @example <EjectIcon className="size-4" />
 */
export function EjectIcon({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
			className={className}
		>
			<path d="M12 5l7 9H5l7-9z" />
			<path d="M5 19h14" />
		</svg>
	);
}
