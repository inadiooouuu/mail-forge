import { Download, FileText } from "lucide-react";
import { useT } from "@/shared/lib/i18n";
import { cvtR2Url, formatBytes } from "@/shared/lib/utils";
import type { Attachment } from "@/shared/types/models";

export function MailAttachments({
	attachments,
}: {
	attachments?: Attachment[];
}) {
	const t = useT();
	const items = (attachments ?? []).filter((att) => !att.cid);
	if (items.length === 0) return null;

	return (
		<div className="mt-6">
			<div className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
				{t("attachments")} ({items.length})
			</div>
			<div className="flex flex-wrap gap-3">
				{items.map((att, index) => (
					<div
						key={att.attId ?? `${att.filename}-${index}`}
						className="flex w-56 items-center gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3 shadow-sm"
					>
						<div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-zinc-100 dark:bg-zinc-900 text-zinc-500">
							<FileText className="h-5 w-5" />
						</div>
						<div className="min-w-0 flex-1">
							<div className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
								{att.filename}
							</div>
							<div className="text-xs text-zinc-500 dark:text-zinc-400">
								{formatBytes(att.size)}
							</div>
						</div>
						<a
							href={cvtR2Url(att.key)}
							download={att.filename}
							aria-label={t("download")}
							title={t("download")}
							className="shrink-0 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
						>
							<Download className="h-4 w-4" />
						</a>
					</div>
				))}
			</div>
		</div>
	);
}
