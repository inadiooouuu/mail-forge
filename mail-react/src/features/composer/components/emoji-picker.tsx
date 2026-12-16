import { useEffect, useRef, useState } from "react";
import {
	EMOJI_CATEGORIES,
	type EmojiItem,
	POPULAR_EMOJIS,
} from "@/shared/lib/emoji-data";
import { useT } from "@/shared/lib/i18n";
import { cn } from "@/shared/lib/utils";

const RECENT_LIMIT = 20;
// Module-level "recent" list shared across picker openings; feeds the first category.
let recentEmojis: EmojiItem[] = [];

function recordRecent(item: EmojiItem) {
	recentEmojis = [
		item,
		...recentEmojis.filter((e) => e.char !== item.char),
	].slice(0, RECENT_LIMIT);
}

interface EmojiPickerProps {
	onPick: (char: string) => void;
	onClose: () => void;
}

export function EmojiPicker({ onPick, onClose }: EmojiPickerProps) {
	const t = useT();
	const ref = useRef<HTMLDivElement>(null);
	const [query, setQuery] = useState("");
	const [activeCategory, setActiveCategory] = useState("recent");

	useEffect(() => {
		const onDown = (e: MouseEvent) => {
			const target = e.target as Element;
			// The trigger button toggles the picker itself; don't close-then-reopen.
			if (target.closest?.("[data-picker-trigger]")) return;
			if (ref.current && !ref.current.contains(target)) onClose();
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") onClose();
		};
		document.addEventListener("mousedown", onDown);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("mousedown", onDown);
			document.removeEventListener("keydown", onKey);
		};
	}, [onClose]);

	const categories = EMOJI_CATEGORIES.map((cat) =>
		cat.id === "recent" ? { ...cat, emojis: recentEmojis } : cat,
	);
	const q = query.trim().toLowerCase();
	const filtered = categories
		.map((cat) => ({
			...cat,
			emojis: q ? cat.emojis.filter((e) => e.name.includes(q)) : cat.emojis,
		}))
		.filter((cat) => cat.emojis.length > 0);

	const allEmojis = EMOJI_CATEGORIES.flatMap((cat) => cat.emojis);
	const popular: EmojiItem[] = POPULAR_EMOJIS.map(
		(char) => allEmojis.find((e) => e.char === char) ?? { char, name: char },
	);

	const pick = (item: EmojiItem) => {
		recordRecent(item);
		onPick(item.char);
		onClose();
	};

	const jumpTo = (id: string) => {
		setActiveCategory(id);
		document
			.getElementById(`emoji-cat-${id}`)
			?.scrollIntoView({ block: "start" });
	};

	return (
		<div
			ref={ref}
			className="absolute bottom-full left-0 z-10 mb-2 w-[260px] overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-2xl"
		>
			<div className="p-2">
				<input
					type="text"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					placeholder="Search…"
					aria-label="Search emoji"
					className="h-8 w-full rounded-lg bg-zinc-100 dark:bg-zinc-800 px-3 text-xs text-zinc-800 dark:text-zinc-100 placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
				/>
			</div>

			{!q && (
				<div className="px-2 pb-2">
					<div className="px-1 pb-1 text-[11px] uppercase tracking-wide text-zinc-400">
						Popular
					</div>
					<div className="flex gap-1">
						{popular.map((item) => (
							<button
								key={item.char}
								type="button"
								onClick={() => pick(item)}
								className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-base hover:bg-zinc-100 dark:hover:bg-zinc-800"
							>
								{item.char}
							</button>
						))}
					</div>
				</div>
			)}

			<div className="max-h-[200px] overflow-y-auto border-t border-zinc-100 dark:border-zinc-800 px-2 py-2">
				{filtered.length === 0 && (
					<div className="py-4 text-center text-xs text-zinc-400">
						{t("noEmojiFound")}
					</div>
				)}
				{filtered.map((cat) => (
					<div key={cat.id} id={`emoji-cat-${cat.id}`} className="mb-2">
						<div className="px-1 pb-1 text-[11px] uppercase tracking-wide text-zinc-400">
							{cat.label}
						</div>
						<div className="grid grid-cols-7 gap-0.5">
							{cat.emojis.map((item) => (
								<button
									key={`${cat.id}-${item.char}`}
									type="button"
									title={item.name}
									aria-label={item.name}
									onClick={() => pick(item)}
									className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
								>
									{item.char}
								</button>
							))}
						</div>
					</div>
				))}
			</div>

			<div className="flex items-center justify-around border-t border-zinc-100 dark:border-zinc-800 px-1 py-1">
				{EMOJI_CATEGORIES.map((cat) => (
					<button
						key={cat.id}
						type="button"
						title={cat.label}
						aria-label={cat.label}
						onClick={() => jumpTo(cat.id)}
						className={cn(
							"flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800",
							activeCategory === cat.id &&
								"bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400",
						)}
					>
						{cat.icon}
					</button>
				))}
			</div>
		</div>
	);
}
