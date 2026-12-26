"use client";

import { useEffect, useState } from "react";
import { DeckKey } from "~/components/ui/DeckKey";
import { Plate } from "~/components/ui/Plate";

export function CookieBanner() {
	const [isVisible, setIsVisible] = useState(false);

	useEffect(() => {
		const hasAcceptedCookies = localStorage.getItem("cookieConsent");
		if (!hasAcceptedCookies) {
			setIsVisible(true);
		}
	}, []);

	function handleAccept() {
		localStorage.setItem("cookieConsent", "true");
		setIsVisible(false);
	}

	if (!isVisible) {
		return null;
	}

	return (
		<Plate label="Cookie notice">
			<p className="flex-1">
				No tracking, no analytics. Cookie only for your YouTube login.
			</p>
			<DeckKey label="Okay" onClick={handleAccept} />
		</Plate>
	);
}
