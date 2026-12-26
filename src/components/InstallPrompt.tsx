"use client";

import { Share } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DeckKey } from "~/components/ui/DeckKey";
import { Plate } from "~/components/ui/Plate";

type Platform = "ios" | "android";

export function InstallPrompt() {
	const [isVisible, setIsVisible] = useState(false);
	const [platform, setPlatform] = useState<Platform | null>(null);
	const deferredPrompt = useRef<BeforeInstallPromptEvent | null>(null);

	useEffect(() => {
		const isStandalone =
			window.matchMedia("(display-mode: standalone)").matches ||
			(navigator as unknown as { standalone?: boolean }).standalone === true;
		if (isStandalone) return;

		if (localStorage.getItem("installPromptDismissed") === "true") return;

		const ua = navigator.userAgent;
		const isIOS =
			/iPhone|iPad|iPod/.test(ua) &&
			/Safari/.test(ua) &&
			!/CriOS|FxiOS|EdgiOS/.test(ua);

		if (isIOS) {
			setPlatform("ios");
			const timer = setTimeout(() => setIsVisible(true), 5000);
			return () => clearTimeout(timer);
		}

		function handlePrompt(e: BeforeInstallPromptEvent) {
			e.preventDefault();
			deferredPrompt.current = e;
			setPlatform("android");
			setTimeout(() => setIsVisible(true), 3000);
		}

		window.addEventListener("beforeinstallprompt", handlePrompt);
		return () =>
			window.removeEventListener("beforeinstallprompt", handlePrompt);
	}, []);

	function handleDismiss() {
		localStorage.setItem("installPromptDismissed", "true");
		setIsVisible(false);
	}

	async function handleInstall() {
		if (!deferredPrompt.current) return;
		await deferredPrompt.current.prompt();
		await deferredPrompt.current.userChoice;
		deferredPrompt.current = null;
		handleDismiss();
	}

	if (!isVisible) return null;

	if (platform === "ios") {
		return (
			<Plate label="Install app">
				<p className="flex-1">
					Tap <Share className="inline-block size-4 align-text-bottom" /> then
					&ldquo;Add to Home Screen&rdquo; for the full experience.
				</p>
				<DeckKey label="Got it" onClick={handleDismiss} />
			</Plate>
		);
	}

	return (
		<Plate label="Install app">
			<p className="flex-1">Install it for the full experience.</p>
			<DeckKey label="Not now" onClick={handleDismiss} />
			<DeckKey label="Install" active onClick={handleInstall} />
		</Plate>
	);
}
