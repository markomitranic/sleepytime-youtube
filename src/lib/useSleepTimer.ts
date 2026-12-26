import { useCallback, useEffect, useMemo, useState } from "react";

export type SleepTimer = {
	isActive: boolean;
	durationMinutes: number;
	startTime?: number;
	minutesLeft?: number;
	untilVideoEnd?: boolean;
	expired?: boolean;
};

export type SleepTimerActions = {
	setSleepTimer: (durationMinutes: number) => void;
	sleepAtVideoEnd: () => void;
	deactivateSleepTimer: () => void;
	dismissSleepExpiry: () => void;
	triggerSleep: () => void;
};

const DEFAULT_TIMER: SleepTimer = { isActive: false, durationMinutes: 30 };

export function useSleepTimer(): {
	sleepTimer: SleepTimer;
	isPaused: boolean;
	sleepTimerActions: SleepTimerActions;
	resetSleepTimer: () => void;
} {
	const [sleepTimer, setSleepTimerState] = useState<SleepTimer>(DEFAULT_TIMER);
	const [isPaused, setIsPaused] = useState(false);

	const setSleepTimer = useCallback((durationMinutes: number) => {
		setIsPaused(false);
		setSleepTimerState({
			isActive: true,
			durationMinutes,
			startTime: Date.now(),
			minutesLeft: durationMinutes,
		});
	}, []);

	const sleepAtVideoEnd = useCallback(() => {
		setIsPaused(false);
		setSleepTimerState((prev) => ({
			isActive: true,
			durationMinutes: prev.durationMinutes,
			untilVideoEnd: true,
		}));
	}, []);

	const deactivateSleepTimer = useCallback(() => {
		setSleepTimerState((prev) => ({
			isActive: false,
			durationMinutes: prev.durationMinutes,
			expired: false,
		}));
	}, []);

	const dismissSleepExpiry = useCallback(() => {
		setSleepTimerState((prev) =>
			prev.expired ? { ...prev, expired: false } : prev,
		);
	}, []);

	const triggerSleep = useCallback(() => {
		setIsPaused(true);
		setSleepTimerState((prev) => ({
			...prev,
			isActive: false,
			expired: true,
		}));
	}, []);

	const resetSleepTimer = useCallback(() => {
		setSleepTimerState(DEFAULT_TIMER);
		setIsPaused(false);
	}, []);

	const { isActive, startTime, durationMinutes } = sleepTimer;
	useEffect(() => {
		if (!isActive || !startTime) return;

		const endsAt = startTime + durationMinutes * 60_000;
		const interval = setInterval(() => {
			const msLeft = endsAt - Date.now();
			if (msLeft <= 0) return triggerSleep();
			const minutesLeft = Math.ceil(msLeft / 60_000);
			setSleepTimerState((prev) =>
				prev.minutesLeft === minutesLeft ? prev : { ...prev, minutesLeft },
			);
		}, 1000);

		return () => clearInterval(interval);
	}, [isActive, startTime, durationMinutes, triggerSleep]);

	const sleepTimerActions = useMemo(
		() => ({
			setSleepTimer,
			sleepAtVideoEnd,
			deactivateSleepTimer,
			dismissSleepExpiry,
			triggerSleep,
		}),
		[
			setSleepTimer,
			sleepAtVideoEnd,
			deactivateSleepTimer,
			dismissSleepExpiry,
			triggerSleep,
		],
	);

	return {
		sleepTimer,
		isPaused,
		sleepTimerActions,
		resetSleepTimer,
	};
}
