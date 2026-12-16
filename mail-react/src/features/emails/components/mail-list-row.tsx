import dayjs from "dayjs";
import { Paperclip, Star, Trash2 } from "lucide-react";
import { cn, formatInitials } from "@/shared/lib/utils";
import type { Email } from "@/shared/types/models";

export const AVATAR_TONES = [
	"bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
	"bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
	"bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
	"bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
	"bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
];

export function avatarTone(seed: string) {
	let hash = 0;
	for (let i = 0; i < seed.length; i++) hash = (hash + seed.charCodeAt(i)) | 0;
	return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

export function formatRowTime(value: string) {
	const d = dayjs(value);
	return d.isSame(dayjs(), "day") ? d.format("HH:mm") : d.format("DD MMM");
}

interface MailListRowProps {
	email: Email;
	partyName: string;
	partyEmail: string;
	snippet: string;
	selected: boolean;
	onSelect: () => void;
	onToggleStar: () => void;
	onDelete: () => void;
}

export function MailListRow({
	email,
	partyName,
	partyEmail,
	snippet,
	selected,
	onSelect,
	onToggleStar,
	onDelete,
}: MailListRowProps) {
	const hasAttachments = (email.attList?.length ?? 0) > 0;
	const unread = email.unread === 0;

	return (
		<div
			className={cn(
				"group relative flex h-[92px] gap-3 px-4 py-3 transition-colors",
				selected
					? "bg-white shadow-md dark:bg-zinc-900"
					: "bg-zinc-50 hover:bg-white dark:bg-zinc-950 dark:hover:bg-zinc-900",
			)}
		>
			<button
				type="button"
				onClick={onSelect}
				aria-label={email.subject || "(No subject)"}
				className="absolute inset-0 cursor-pointer"
			/>
			<div className="pointer-events-none relative flex min-w-0 flex-1 gap-3">
				<span
					className={cn(
						"flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
						avatarTone(partyEmail || partyName || "x"),
					)}
				>
					{formatInitials(partyName || partyEmail)}
				</span>
				<div className="min-w-0 flex-1">
					<div className="truncate text-[13px] text-zinc-500 dark:text-zinc-400">
						{partyName || partyEmail}
					</div>
					<div
						className={cn(
							"truncate text-[15px] text-zinc-900 dark:text-zinc-100",
							unread ? "font-bold" : "font-semibold",
						)}
					>
						{email.subject || "(No subject)"}
					</div>
					<div className="line-clamp-2 text-xs leading-snug text-zinc-500 dark:text-zinc-400">
						{snippet}
					</div>
				</div>
			</div>
			<div className="relative flex shrink-0 flex-col items-end justify-between">
				<span className="pointer-events-none text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
					{formatRowTime(email.createTime)}
				</span>
				<div className="flex items-center gap-1.5">
					{hasAttachments && (
						<Paperclip className="pointer-events-none h-3.5 w-3.5 text-zinc-400" />
					)}
					<button
						type="button"
						onClick={onDelete}
						className="hidden text-zinc-400 hover:text-red-600 group-hover:block cursor-pointer"
						aria-label="Delete"
					>
						<Trash2 className="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						onClick={onToggleStar}
						className="cursor-pointer"
						aria-label="Toggle star"
					>
						<Star
							className={cn(
								"h-3.5 w-3.5",
								email.isStar
									? "fill-[#FC7462] text-[#FC7462]"
									: "text-zinc-400 hover:text-[#FC7462]",
							)}
						/>
					</button>
				</div>
			</div>
		</div>
	);
}
