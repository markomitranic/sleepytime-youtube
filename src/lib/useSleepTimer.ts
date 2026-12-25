import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type SleepTimer = {
	isActive: boolean;
	durationMinutes: number;
	startTime?: number;
	remainingMinutes?: number;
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
	const triggerSleepRef = useRef<(() => void) | null>(null);

	const setSleepTimer = useCallback((durationMinutes: number) => {
		setSleepTimerState({
			isActive: true,
			durationMinutes,
			startTime: Date.now(),
			remainingMinutes: durationMinutes,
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
		setSleepTimerState({
			isActive: true,
			durationMinutes: additionalMinutes,
			startTime: Date.now(),
			remainingMinutes: additionalMinutes,
			expired: false,
		});
	}, []);

	const triggerSleep = useCallback(() => {
		setIsPaused(true);
		setSleepTimerState((prev) => ({ ...prev, isActive: false, expired: true }));
	}, []);

	triggerSleepRef.current = triggerSleep;

	const resetSleepTimer = useCallback(() => {
		setSleepTimerState(DEFAULT_TIMER);
		setIsPaused(false);
	}, []);

	// Checks every second but only re-renders when the shown minute changes:
	// this state feeds the whole player, all night long
	useEffect(() => {
		if (!sleepTimer.isActive || !sleepTimer.startTime) return;

		const interval = setInterval(() => {
			setSleepTimerState((prev) => {
				if (!prev.isActive || !prev.startTime) return prev;

				const elapsedMinutes = (Date.now() - prev.startTime) / 60_000;
				const remainingMinutes = Math.ceil(
					prev.durationMinutes - elapsedMinutes,
				);

				if (remainingMinutes <= 0) {
					setTimeout(() => triggerSleepRef.current?.(), 0);
					return prev;
				}

				if (remainingMinutes === prev.remainingMinutes) return prev;
				return { ...prev, remainingMinutes };
			});
		}, 1000);

		return () => clearInterval(interval);
	}, [sleepTimer.isActive, sleepTimer.startTime]);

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
