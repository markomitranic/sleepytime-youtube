"use client";

import { Moon } from "lucide-react";
import { useSleepyFadeout } from "~/components/SleepyFadeoutContext";
import { Button } from "~/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "~/components/ui/dialog";
import { cn } from "~/lib/utils";

export function VideoEndedDialog({
	open,
	onOpenChange,
	canEdit,
	onRemoveAndPlayNext,
	onPlayNext,
	onDismiss,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	canEdit: boolean;
	onRemoveAndPlayNext: () => void;
	onPlayNext: () => void;
	onDismiss: () => void;
}) {
	const { isFadedOut } = useSleepyFadeout();

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="p-0 overflow-hidden transition-opacity">
				<div
					className={cn(
						"p-6 flex flex-col items-center text-center gap-4 transition-colors duration-1000",
						isFadedOut && "bg-black",
					)}
				>
					<div className="size-16 rounded-full bg-blue-500/10 flex items-center justify-center">
						<Moon className="size-8 text-blue-400" />
					</div>
					<DialogHeader
						className={cn(
							"p-0 transition-colors duration-1000",
							isFadedOut && "text-gray-500",
						)}
					>
						<DialogTitle>Sleepy yet?</DialogTitle>
						<DialogDescription
							className={cn(
								"transition-colors duration-1000",
								isFadedOut && "text-gray-700",
							)}
						>
							This is a good place to stop watching. Your phone will go to sleep
							unless you explicitly decide to continue.
						</DialogDescription>
					</DialogHeader>
				</div>
				<DialogFooter
					className={cn(
						"gap-8 p-4 flex-col transition-colors duration-1000",
						isFadedOut && "bg-black",
					)}
				>
					<Button
						className={cn(
							"border block w-full transition-colors duration-1000",
							isFadedOut && "bg-gray-900 text-gray-400  border-gray-500",
						)}
						onClick={() => {
							if (canEdit) {
								onRemoveAndPlayNext();
							} else {
								onPlayNext();
							}
						}}
					>
						{canEdit ? "Remove & Play Next" : "Play Next"}
					</Button>
					<Button
						className={"w-full block text-gray-500"}
						variant="ghost"
						onClick={onDismiss}
					>
						Dismiss
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
