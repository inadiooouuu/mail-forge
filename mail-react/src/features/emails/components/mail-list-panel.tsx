import { ChevronDown, RefreshCw, Search } from "lucide-react";
import { useT } from "@/shared/lib/i18n";
import { cn, recipientLabel } from "@/shared/lib/utils";
import type { Email } from "@/shared/types/models";
import { MailListRow } from "./mail-list-row";

interface MailListPanelProps {
	mailbox: "inbox" | "sent" | "starred";
	rows: Email[];
	selectedId: number | null;
	onSelect: (id: number) => void;
	onToggleStar: (email: Email) => void;
	onDelete: (email: Email) => void;
	searchText: string;
	onSearchChange: (value: string) => void;
	onRefresh: () => void;
	isFetching: boolean;
}

export function MailListPanel({
	mailbox,
	rows,
	selectedId,
	onSelect,
	onToggleStar,
	onDelete,
	searchText,
	onSearchChange,
	onRefresh,
	isFetching,
}: MailListPanelProps) {
	const t = useT();

	return (
		<div className="flex h-full w-[320px] shrink-0 flex-col border-r border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 xl:w-[360px]">
			<div className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 px-3 py-2.5">
				{mailbox !== "starred" && (
					<div className="relative min-w-0 flex-1">
						<Search className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-zinc-400" />
						<input
							id="mail-search-input"
							value={searchText}
							onChange={(e) => onSearchChange(e.target.value)}
							placeholder={`${t("search")}…`}
							className="h-8 w-full rounded-md bg-transparent pl-7 pr-2 text-sm placeholder:text-zinc-400 focus:outline-none"
						/>
					</div>
				)}
				<span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
					{t("recent")}
					<ChevronDown className="h-3.5 w-3.5" />
				</span>
				<button
					type="button"
					onClick={onRefresh}
					aria-label="Refresh"
					className="shrink-0 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
				>
					<RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
				</button>
			</div>
			<div className="flex-1 overflow-y-auto">
				{rows.length === 0 && !isFetching && (
					<div className="py-16 text-center text-sm text-zinc-400">
						{t("noMessagesFound")}
					</div>
				)}
				{rows.map((email) => {
					const recipient = recipientLabel(email.recipient);
					const partyName =
						mailbox === "sent" ? recipient : email.name || email.sendEmail;
					const partyEmail = mailbox === "sent" ? recipient : email.sendEmail;
					return (
						<MailListRow
							key={email.emailId}
							email={email}
							partyName={partyName}
							partyEmail={partyEmail}
							snippet={email.listText ?? email.text ?? ""}
							selected={email.emailId === selectedId}
							onSelect={() => onSelect(email.emailId)}
							onToggleStar={() => onToggleStar(email)}
							onDelete={() => onDelete(email)}
						/>
					);
				})}
			</div>
		</div>
	);
}
