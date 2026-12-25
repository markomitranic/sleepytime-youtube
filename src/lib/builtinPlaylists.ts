export type BuiltinPlaylist = {
	id: string;
	title: string;
	/** @see https://youtube-thumbnail-grabber.com */
	thumbnail: string;
	channel?: string;
};

export const BUILTIN_PLAYLISTS: BuiltinPlaylist[] = [
	{
		id: "PLbRxQtYzom4NZnuTE7G22nByvhUJNnT2i",
		title: "Painting Restoration",
		channel: "Baumgartner Restoration",
		thumbnail: "/restoration.jpg",
	},
	{
		id: "PLdvzE2TS0UFKSqqogxzoA7miRHATFMXZH",
		title: "Skyrim Homes",
		channel: "SkyrimPlus",
		thumbnail: "/skyrim.jpg",
	},
	{
		id: "PLPX6lu9kG1JXEdTsF1GSWzZ8qQA_3aUMs",
		title: "Slowed + Reverb",
		channel: "MrManafon",
		thumbnail: "/slowedreverb.jpg",
	},
	{
		id: "PLXZYfNCCCIGZNcKJYLDf9hi7MSWSKjag9",
		title: "Bob Ross - The Joy of Painting",
		thumbnail: "/bobross.jpg",
	},
	{
		id: "PLVTclEEyY1SKFumpT86h-y6jikkEUKIAH",
		title: "Tolkien Lore",
		thumbnail: "/tolkien.jpg",
	},
	{
		id: "PL1jwNlafHh-A5G-VmMdRarvch-Kc0CqM7",
		title: "Cabin Life",
		thumbnail: "/rosie.avif",
	},
	{
		id: "PL079N-V25lxJpFu9kivvKGyyhcxrAKeBB",
		title: "Cyberpunk 2077 PS5",
		channel: "clivical",
		thumbnail: "/cyberpunk.jpg",
	},
	{
		id: "PLKtxx9TnH76SXumAiJX3N7Y36G2Gxi8zc",
		title: "Semiconductor Lore",
		channel: "Asianometry",
		thumbnail: "/semiconductor.jpg",
	},
];
