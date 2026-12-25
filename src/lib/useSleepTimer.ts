import { useCallback, useEffect, useMemo, useState } from "react";

export type SleepTimer = {
	isActive: boolean;
	durationMinutes: number;
	startTime?: number;
	expired?: boolean;
};

export type SleepTimerActions = {
	setSleepTimer: (durationMinutes: number) => void;
	deactivateSleepTimer: () => void;
	dismissSleepExpiry: () => void;
	prolongSleepTimer: (additionalMinutes: number) => void;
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
		});
	}, []);

	const deactivateSleepTimer = useCallback(() => {
		setSleepTimerState((prev) => ({
			isActive: false,
			durationMinutes: prev.durationMinutes,
			expired: false,
		}));
	}, []);

	const dismissSleepExpiry = useCallback(() => {
		setSleepTimerState((prev) => ({
			...prev,
			expired: false,
			isActive: false,
		}));
	}, []);

	const prolongSleepTimer = useCallback((additionalMinutes: number) => {
		setIsPaused(false);
		setSleepTimerState({
			isActive: true,
			durationMinutes: additionalMinutes,
			startTime: Date.now(),
			expired: false,
		});
	}, []);

	const triggerSleep = useCallback(() => {
		setIsPaused(true);
		setSleepTimerState((prev) => ({ ...prev, isActive: false, expired: true }));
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
			if (Date.now() >= endsAt) triggerSleep();
		}, 1000);

		return () => clearInterval(interval);
	}, [isActive, startTime, durationMinutes, triggerSleep]);

	const sleepTimerActions = useMemo(
		() => ({
			setSleepTimer,
			deactivateSleepTimer,
			dismissSleepExpiry,
			prolongSleepTimer,
			triggerSleep,
		}),
		[
			setSleepTimer,
			deactivateSleepTimer,
			dismissSleepExpiry,
			prolongSleepTimer,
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
