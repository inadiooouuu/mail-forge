import dayjs from "dayjs";
import { ChevronLeft, ChevronRight, Reply, Star, Trash2 } from "lucide-react";
import { ShadowHtmlViewer } from "@/features/emails/shadow-html-viewer";
import { useT } from "@/shared/lib/i18n";
import { AuthPermissionCheck } from "@/shared/lib/perm";
import { cn, formatInitials } from "@/shared/lib/utils";
import type { Email } from "@/shared/types/models";
import { Button } from "@/shared/ui/button";
import { MailAttachments } from "./mail-attachments";
import { avatarTone } from "./mail-list-row";

interface MailDetailPanelProps {
	email: Email | null;
	mailbox: "inbox" | "sent" | "starred";
	index: number;
	total: number;
	onPrev: () => void;
	onNext: () => void;
	onToggleStar: () => void;
	onDelete: () => void;
	onReply: () => void;
}

export function MailDetailPanel({
	email,
	mailbox,
	index,
	total,
	onPrev,
	onNext,
	onToggleStar,
	onDelete,
	onReply,
}: MailDetailPanelProps) {
	const t = useT();

	if (!email) {
		return (
			<div className="flex min-w-0 flex-1 items-center justify-center bg-white dark:bg-zinc-950 text-sm text-zinc-400">
				{t("selectMessage")}
			</div>
		);
	}

	const sender = email.name || email.sendEmail;

	return (
		<div className="flex min-w-0 flex-1 flex-col bg-white dark:bg-zinc-950">
			<div className="flex items-center gap-1 border-b border-zinc-100 dark:border-zinc-800 px-6 py-2.5">
				{mailbox !== "sent" && (
					<AuthPermissionCheck module="email" rule="send">
						<Button
							variant="ghost"
							size="icon"
							onClick={onReply}
							title={t("reply")}
							aria-label={t("reply")}
						>
							<Reply className="h-4 w-4" />
						</Button>
					</AuthPermissionCheck>
				)}
				<div className="ml-auto flex items-center gap-1 text-sm text-zinc-600 dark:text-zinc-300">
					<Button
						variant="ghost"
						size="icon"
						onClick={onPrev}
						disabled={index <= 0}
						aria-label="Previous"
					>
						<ChevronLeft className="h-4 w-4" />
					</Button>
					<span className="tabular-nums px-1">
						{index + 1} {t("of")} {total}
					</span>
					<Button
						variant="ghost"
						size="icon"
						onClick={onNext}
						disabled={index >= total - 1}
						aria-label="Next"
					>
						<ChevronRight className="h-4 w-4" />
					</Button>
				</div>
				<div className="ml-2 flex items-center gap-1">
					<Button
						variant="ghost"
						size="icon"
						onClick={onToggleStar}
						aria-label="Toggle star"
					>
						<Star
							className={cn(
								"h-4 w-4",
								email.isStar && "fill-[#FC7462] text-[#FC7462]",
							)}
						/>
					</Button>
					<Button
						variant="ghost"
						size="icon"
						onClick={onDelete}
						aria-label={t("delete")}
					>
						<Trash2 className="h-4 w-4" />
					</Button>
				</div>
			</div>

			<div className="flex-1 overflow-y-auto px-8 py-6">
				<div className="flex items-center gap-3">
					<span
						className={cn(
							"flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full text-sm font-semibold",
							avatarTone(email.sendEmail || sender || "x"),
						)}
					>
						{formatInitials(sender)}
					</span>
					<div className="min-w-0 flex-1">
						<div className="truncate text-sm font-bold text-zinc-900 dark:text-zinc-100">
							{sender}
						</div>
						<div className="truncate text-xs font-semibold text-emerald-600 dark:text-emerald-400">
							{email.sendEmail}
						</div>
					</div>
					<div className="shrink-0 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
						{dayjs(email.createTime).format("DD MMM YYYY — HH:mm")}
					</div>
				</div>

				<h1 className="mt-6 text-[22px] font-bold leading-tight text-zinc-900 dark:text-zinc-100">
					{email.subject || t("noSubject")}
				</h1>

				<div className="mt-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
					{email.content ? (
						<ShadowHtmlViewer html={email.content} />
					) : (
						<pre className="whitespace-pre-wrap font-sans">{email.text}</pre>
					)}
				</div>

				<MailAttachments attachments={email.attList} />
			</div>
		</div>
	);
}
