"use client";

import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useEmbedTap } from "~/lib/useEmbedTap";

const IDLE_TIMEOUT_MS = 5000;

const IsFadedOutContext = createContext<boolean | null>(null);

const SleepyActionsContext = createContext<{
	setHold: (held: boolean) => void;
	wake: () => void;
	fadeOut: () => void;
} | null>(null);

/**
 * Owns idle fading for the app: any activity wakes the UI, 5s of quiet dims it.
 *
 * Taps inside the video embed count as activity too.
 * @example <SleepyFadeoutProvider>{children}</SleepyFadeoutProvider>
 */
export function SleepyFadeoutProvider({
	children,
}: {
	children: React.ReactNode;
}) {
	const [isFadedOut, setIsFadedOut] = useState(false);
	const isFadedOutRef = useRef(false);
	const holdCountRef = useRef(0);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const wake = useCallback(() => {
		isFadedOutRef.current = false;
		setIsFadedOut(false);
		if (timerRef.current) clearTimeout(timerRef.current);
		if (holdCountRef.current > 0) return;
		timerRef.current = setTimeout(() => {
			isFadedOutRef.current = true;
			setIsFadedOut(true);
		}, IDLE_TIMEOUT_MS);
	}, []);

	const setHold = useCallback(
		(held: boolean) => {
			const wasHeld = holdCountRef.current > 0;
			holdCountRef.current += held ? 1 : -1;
			const isHeld = holdCountRef.current > 0;
			if (isHeld !== wasHeld) wake();
		},
		[wake],
	);

	const fadeOut = useCallback(() => {
		if (timerRef.current) clearTimeout(timerRef.current);
		isFadedOutRef.current = true;
		setIsFadedOut(true);
	}, []);

	useEffect(() => {
		const registerActivity = (event: Event) => {
			const fromShield =
				event.target instanceof Element &&
				event.target.closest("[data-wake-shield]");
			if (fromShield) return;
			wake();
		};

		const onKeyDownCapture = (event: KeyboardEvent) => {
			if (!isFadedOutRef.current) {
				wake();
				return;
			}

			event.preventDefault();
			event.stopImmediatePropagation();
			wake();
		};

		const events = ["pointerdown", "pointermove", "scroll", "wheel"];
		for (const event of events)
			window.addEventListener(event, registerActivity);
		window.addEventListener("keydown", onKeyDownCapture, true);
		wake();

		return () => {
			for (const event of events)
				window.removeEventListener(event, registerActivity);
			window.removeEventListener("keydown", onKeyDownCapture, true);
			if (timerRef.current) clearTimeout(timerRef.current);
		};
	}, [wake]);

	useEmbedTap(wake);

	// Lets CSS freeze ambient animations while nobody is looking
	useEffect(() => {
		document.documentElement.toggleAttribute("data-asleep", isFadedOut);
	}, [isFadedOut]);

	const actions = useMemo(
		() => ({ setHold, wake, fadeOut }),
		[setHold, wake, fadeOut],
	);

	return (
		<SleepyActionsContext.Provider value={actions}>
			<IsFadedOutContext.Provider value={isFadedOut}>
				{children}
			</IsFadedOutContext.Provider>
		</SleepyActionsContext.Provider>
	);
}

/**
 * Covers its `relative` parent while faded, so the first tap only lights the UI.
 *
 * Over the video it keeps a sleepy tap from toggling playback: the embed
 * treats any tap as play/pause, even with its controls hidden.
 * @example <WakeShield /> // inside the deck's or the screen's relative wrapper
 */
export function WakeShield() {
	const { isFadedOut } = useSleepyFadeout();
	const { wake } = useSleepyActions();
	if (!isFadedOut) return null;

	return (
		<button
			type="button"
			tabIndex={-1}
			aria-label="Wake controls"
			data-wake-shield
			onClick={wake}
			className="absolute inset-0 z-40 cursor-default border-0 bg-transparent p-0"
		/>
	);
}

/**
 * Holds the UI awake for as long as `active` is true.
 *
 * Panels and trays are places to look at, not to watch the video through — the
 * idle fade would dim exactly what the user just opened. Holds are counted, so
 * overlapping callers each release their own.
 * @example useKeepAwake(openPanel !== null); // no fade while any tray is out
 */
export function useKeepAwake(active: boolean) {
	const { setHold } = useSleepyActions();

	useEffect(() => {
		if (!active) return;
		setHold(true);
		return () => setHold(false);
	}, [active, setHold]);
}

/**
 * Reads whether the UI is asleep. Re-renders the caller on every fade.
 * @example const { isFadedOut } = useSleepyFadeout();
 */
export function useSleepyFadeout() {
	const isFadedOut = useContext(IsFadedOutContext);
	if (isFadedOut === null) {
		throw new Error(
			"useSleepyFadeout must be used within a SleepyFadeoutProvider",
		);
	}
	return { isFadedOut };
}

/**
 * Controls the idle fade without re-rendering when it happens.
 * @example const { wake, fadeOut } = useSleepyActions();
 */
export function useSleepyActions() {
	const actions = useContext(SleepyActionsContext);
	if (!actions) {
		throw new Error(
			"useSleepyActions must be used within a SleepyFadeoutProvider",
		);
	}
	return actions;
}
