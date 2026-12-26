import { useSyncExternalStore } from "react";

const NOTICE_MS = 5000;

type Notice = {
	message: string;
	action?: { label: string; onPress: () => void };
	onExpire?: () => void;
	durationMs?: number;
};

let current: Notice | null = null;
let waiting: Notice | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function show(notice: Notice | null) {
	clearTimeout(timer);
	current = notice;
	if (notice) timer = setTimeout(expire, notice.durationMs ?? NOTICE_MS);
	for (const listener of listeners) listener();
}

function showWaiting() {
	const next = waiting;
	waiting = null;
	show(next);
}

function expire() {
	const expired = current;
	showWaiting();
	expired?.onExpire?.();
}

/**
 * Prints a message on the LCD for a few seconds, with an optional action word.
 *
 * `onExpire` runs unless the action was taken, which makes it the place to
 * commit an undoable change. Only another undoable notice cuts such a notice
 * short; any other waits for its turn.
 * @example notify({ message: "Tape ejected", action: { label: "Undo", onPress: restore }, onExpire: remove });
 */
export function notify(notice: Notice) {
	if (current?.onExpire && !notice.onExpire) {
		waiting = notice;
		return;
	}
	const replaced = current;
	show(notice);
	replaced?.onExpire?.();
}

/**
 * Runs the current notice's action and clears the glass without expiring it.
 * @example <button onClick={takeNoticeAction}>Undo</button>
 */
export function takeNoticeAction() {
	const action = current?.action;
	showWaiting();
	action?.onPress();
}

/**
 * Reads the notice on the glass, if any.
 * @example const notice = useNotice();
 */
export function useNotice() {
	return useSyncExternalStore(
		subscribe,
		() => current,
		() => null,
	);
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}
