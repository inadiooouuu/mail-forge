export interface EmojiItem {
	char: string;
	name: string;
}

export interface EmojiCategory {
	id: string;
	label: string;
	icon: string;
	emojis: EmojiItem[];
}

export const POPULAR_EMOJIS: string[] = ["😩", "😱", "🤩", "🤤", "😳"];

export const EMOJI_CATEGORIES: EmojiCategory[] = [
	{
		id: "recent",
		label: "Recently used",
		icon: "🕐",
		emojis: [
			{ char: "👍", name: "thumbs up" },
			{ char: "🙏", name: "thank you pray" },
			{ char: "😊", name: "smile happy" },
			{ char: "🎉", name: "party celebration" },
			{ char: "✅", name: "check done" },
			{ char: "🚀", name: "rocket launch" },
		],
	},
	{
		id: "smileys",
		label: "Smileys & people",
		icon: "😊",
		emojis: [
			{ char: "😀", name: "grinning smile" },
			{ char: "😂", name: "joy laugh tears" },
			{ char: "😍", name: "heart eyes love" },
			{ char: "😎", name: "sunglasses cool" },
			{ char: "🤔", name: "thinking hmm" },
			{ char: "😢", name: "sad cry" },
			{ char: "😡", name: "angry mad" },
			{ char: "😴", name: "sleepy zzz" },
			{ char: "🥳", name: "partying celebrate" },
			{ char: "😉", name: "wink" },
			{ char: "🙂", name: "slight smile" },
			{ char: "😅", name: "sweat smile relief" },
		],
	},
	{
		id: "symbols",
		label: "Symbols",
		icon: "♥",
		emojis: [
			{ char: "❤️", name: "red heart love" },
			{ char: "⭐", name: "star" },
			{ char: "✨", name: "sparkles shine" },
			{ char: "🔥", name: "fire hot" },
			{ char: "💯", name: "hundred perfect" },
			{ char: "❗", name: "exclamation important" },
			{ char: "❓", name: "question" },
			{ char: "✔️", name: "check mark" },
			{ char: "➡️", name: "right arrow next" },
			{ char: "🔔", name: "bell notification" },
		],
	},
	{
		id: "food",
		label: "Food & drink",
		icon: "☕",
		emojis: [
			{ char: "☕", name: "coffee cup tea" },
			{ char: "🍕", name: "pizza" },
			{ char: "🍔", name: "burger" },
			{ char: "🍰", name: "cake dessert" },
			{ char: "🍎", name: "apple fruit" },
			{ char: "🍺", name: "beer drink" },
			{ char: "🍷", name: "wine drink" },
			{ char: "🥗", name: "salad healthy" },
		],
	},
	{
		id: "nature",
		label: "Nature",
		icon: "☀",
		emojis: [
			{ char: "☀️", name: "sun sunny" },
			{ char: "🌙", name: "moon night" },
			{ char: "🌧️", name: "rain cloud" },
			{ char: "🌈", name: "rainbow" },
			{ char: "🌸", name: "blossom flower spring" },
			{ char: "🌳", name: "tree nature" },
			{ char: "🐶", name: "dog puppy" },
			{ char: "🐱", name: "cat kitten" },
		],
	},
	{
		id: "travel",
		label: "Travel & places",
		icon: "🗺",
		emojis: [
			{ char: "✈️", name: "airplane travel flight" },
			{ char: "🚗", name: "car drive" },
			{ char: "🏠", name: "house home" },
			{ char: "🏢", name: "office building work" },
			{ char: "🗺️", name: "map world" },
			{ char: "🏖️", name: "beach vacation" },
			{ char: "🚀", name: "rocket launch space" },
			{ char: "⛰️", name: "mountain hike" },
		],
	},
	{
		id: "flags",
		label: "Flags",
		icon: "⚑",
		emojis: [
			{ char: "🏁", name: "checkered flag finish" },
			{ char: "🚩", name: "red flag" },
			{ char: "🎌", name: "crossed flags japan" },
			{ char: "🏳️", name: "white flag surrender" },
			{ char: "🇺🇸", name: "usa united states flag" },
			{ char: "🇬🇧", name: "uk united kingdom flag" },
			{ char: "🇩🇪", name: "germany flag" },
			{ char: "🇫🇷", name: "france flag" },
		],
	},
];
