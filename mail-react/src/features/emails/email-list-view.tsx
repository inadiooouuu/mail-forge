import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import dayjs from "dayjs";
import {
	ChevronLeft,
	ChevronRight,
	MailOpen,
	RefreshCw,
	Search,
	Star,
	Trash2,
	X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { emailDelete, emailList, emailRead } from "@/entities/emails";
import { starAdd, starCancel, starList } from "@/entities/stars";
import { useAccountStore } from "@/shared/hooks/use-account";
import { useEmailStore } from "@/shared/hooks/use-email-store";
import { useT } from "@/shared/lib/i18n";
import { cn, formatInitials, recipientLabel } from "@/shared/lib/utils";
import { inboxWs } from "@/shared/lib/ws-client";
import type { Email } from "@/shared/types/models";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { BasePageLayout } from "@/widgets/base-page-layout";

interface EmailListViewProps {
	mailbox: "inbox" | "sent" | "starred";
}

const PAGE_SIZE = 10;

const AVATAR_TONES = [
	"bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
	"bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
	"bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
	"bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
	"bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
];

function avatarTone(seed: string) {
	let hash = 0;
	for (let i = 0; i < seed.length; i++) hash = (hash + seed.charCodeAt(i)) | 0;
	return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

export function EmailListView({ mailbox }: EmailListViewProps) {
	const t = useT();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const currentAccountId = useAccountStore((s) => s.currentAccountId);
	const currentAccount = useAccountStore((s) => s.currentAccount);
	const searchParams = useEmailStore((s) => s.searchParams);
	const setSearchParams = useEmailStore((s) => s.setSearchParams);
	const resetSearchParams = useEmailStore((s) => s.resetSearchParams);
	const setContentData = useEmailStore((s) => s.setContentData);
	const applyFullList = useEmailStore((s) => s.applyFullList);
	const toContentEmail = useEmailStore((s) => s.toContentEmail);
	const markDetailRead = useEmailStore((s) => s.markDetailRead);

	const [selectedIds, setSelectedIds] = useState<number[]>([]);
	const [page, setPage] = useState(1);
	const [searchText, setSearchText] = useState(searchParams.text);

	const queryKey = [
		"emails",
		mailbox,
		currentAccountId,
		currentAccount?.allReceive,
		searchParams,
	];

	const {
		data: list = [],
		isFetching,
		refetch,
	} = useQuery({
		queryKey,
		enabled: mailbox === "starred" || currentAccountId > 0,
		queryFn: async () => {
			if (mailbox === "starred") {
				const res = await starList(0, 50, 0);
				starList(0, 50, 1)
					.then((full) => applyFullList(full.list ?? []))
					.catch(() => {});
				return res.list ?? [];
			}

			const type = mailbox === "sent" ? 1 : 0;
			const baseParams = {
				accountId: currentAccountId,
				allReceive: currentAccount?.allReceive ?? 0,
				emailId: 0,
				timeSort: 0,
				size: 50,
				type,
				searchType: searchParams.type,
				text: searchParams.text,
				startDate: searchParams.startDate,
				endDate: searchParams.endDate,
			};

			const res = await emailList({ ...baseParams, full: 0 });
			emailList({ ...baseParams, full: 1 })
				.then((full) => applyFullList(full.list ?? []))
				.catch(() => {});
			return res.list ?? [];
		},
	});

	// biome-ignore lint/correctness/useExhaustiveDependencies: reset selection and page when mailbox/account/search changes
	useEffect(() => {
		setSelectedIds([]);
		setPage(1);
	}, [mailbox, currentAccountId, searchParams]);

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
				e.preventDefault();
				document.getElementById("mail-search-input")?.focus();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);

	const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
	const pagedList = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

	const toggleSelect = (id: number) => {
		setSelectedIds((prev) =>
			prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
		);
	};

	const toggleSelectAllPage = () => {
		const pageIds = pagedList.map((e) => e.emailId);
		const allSelected =
			pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
		if (allSelected) {
			setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
		} else {
			setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
		}
	};

	const handleOpen = (email: Email) => {
		const resolved = toContentEmail(email);
		if (email.unread === 0) {
			emailRead([email.emailId]).catch(() => {});
			markDetailRead(email.emailId);
		}
		setContentData({
			email: { ...resolved, unread: 1 },
			delType: "logic",
			showStar: mailbox !== "sent",
			showReply: mailbox !== "sent",
			showUnread: mailbox !== "sent",
		});
		navigate({
			to: "/$mailbox/messages",
			params: { mailbox },
		});
	};

	const handleDeleteSelected = async () => {
		if (!selectedIds.length) return;
		await emailDelete(selectedIds);
		setSelectedIds([]);
		queryClient.invalidateQueries({ queryKey: ["emails"] });
	};

	const handleMarkReadSelected = async () => {
		if (!selectedIds.length) return;
		await emailRead(selectedIds);
		for (const id of selectedIds) markDetailRead(id);
		setSelectedIds([]);
		queryClient.invalidateQueries({ queryKey: ["emails"] });
	};

	const handleToggleStar = async (e: React.MouseEvent, email: Email) => {
		e.stopPropagation();
		if (email.isStar) {
			await starCancel(email.emailId);
		} else {
			await starAdd(email.emailId);
		}
		queryClient.invalidateQueries({ queryKey: ["emails"] });
	};

	const handleSearchSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		setSearchParams({ text: searchText.trim() });
	};

	const title =
		mailbox === "sent"
			? t("sent")
			: mailbox === "starred"
				? t("starred")
				: "Messages";

	const subtitle =
		currentAccount?.email || "Hello! Your conversations start here";

	return (
		<BasePageLayout title={title} subtitle={subtitle} className="w-full">
			<div className="mb-4 flex flex-wrap items-center justify-end gap-2">
				{mailbox !== "starred" && (
					<form
						onSubmit={handleSearchSubmit}
						className="relative hidden sm:block"
					>
						<Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-zinc-400" />
						<input
							id="mail-search-input"
							value={searchText}
							onChange={(e) => setSearchText(e.target.value)}
							placeholder={t("search")}
							className="h-9 w-56 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 pl-8 pr-8 text-sm placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-300"
						/>
						{searchText && (
							<button
								type="button"
								onClick={() => {
									setSearchText("");
									resetSearchParams();
								}}
								className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-zinc-600 cursor-pointer"
							>
								<X className="h-4 w-4" />
							</button>
						)}
					</form>
				)}

				<Button
					variant="outline"
					size="icon"
					onClick={() => {
						refetch();
						if (mailbox === "inbox") inboxWs.retryNow();
					}}
					aria-label="Refresh"
				>
					<RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
				</Button>
			</div>

			{/* Bulk Selection Bar */}
			{selectedIds.length > 0 && (
				<div className="mt-4 flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-xs">
					<span className="font-medium text-zinc-700 dark:text-zinc-300">
						{selectedIds.length} selected
					</span>
					<div className="ml-auto flex items-center gap-1.5">
						{mailbox !== "sent" && (
							<Button
								variant="outline"
								size="sm"
								onClick={handleMarkReadSelected}
							>
								<MailOpen className="h-3.5 w-3.5" />
								Mark read
							</Button>
						)}
						<Button
							variant="outline"
							size="sm"
							className="text-red-600 hover:text-red-700"
							onClick={handleDeleteSelected}
						>
							<Trash2 className="h-3.5 w-3.5" />
							{t("delete")}
						</Button>
					</div>
				</div>
			)}

			{/* Rounded Table Container */}
			<div className="mt-6 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
				<div className="overflow-x-auto">
					<table className="w-full border-collapse text-left">
						<thead>
							<tr className="border-b border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 text-xs font-medium text-zinc-500">
								<th className="w-10 px-4 py-3">
									<input
										type="checkbox"
										checked={
											pagedList.length > 0 &&
											pagedList.every((e) => selectedIds.includes(e.emailId))
										}
										onChange={toggleSelectAllPage}
										className="h-4 w-4 rounded border-zinc-300 cursor-pointer"
										aria-label="Select all"
									/>
								</th>
								<th className="px-4 py-3 font-medium">Subject</th>
								<th className="px-4 py-3 font-medium">
									{mailbox === "sent" ? "To" : "From"}
								</th>
								<th className="px-4 py-3 font-medium">Date</th>
								<th className="px-4 py-3 font-medium">Status</th>
								{mailbox !== "sent" && (
									<th className="w-12 px-4 py-3 text-right font-medium" />
								)}
							</tr>
						</thead>
						<tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
							{pagedList.length === 0 && !isFetching && (
								<tr>
									<td
										colSpan={mailbox === "sent" ? 5 : 6}
										className="py-16 text-center text-sm text-zinc-400"
									>
										{t("noMessagesFound")}
									</td>
								</tr>
							)}
							{pagedList.map((email) => {
								const isUnread = mailbox !== "sent" && email.unread === 0;
								const recipient = recipientLabel(email.recipient);
								const partyName =
									mailbox === "sent"
										? recipient
										: email.name || email.sendEmail;
								const partyEmail =
									mailbox === "sent" ? recipient : email.sendEmail;
								const statusLabel =
									mailbox === "sent" ? "Sent" : isUnread ? "Unread" : "Read";

								return (
									<tr
										key={email.emailId}
										onClick={() => handleOpen(email)}
										className="cursor-pointer transition-colors hover:bg-zinc-50/70 dark:hover:bg-zinc-900/60"
									>
										<td className="px-4 py-3.5">
											<input
												type="checkbox"
												checked={selectedIds.includes(email.emailId)}
												onChange={() => toggleSelect(email.emailId)}
												onClick={(e) => e.stopPropagation()}
												className="h-4 w-4 rounded border-zinc-300 cursor-pointer"
											/>
										</td>
										<td className="px-4 py-3.5 max-w-xs sm:max-w-sm">
											<div
												className={cn(
													"truncate text-sm text-zinc-900 dark:text-zinc-100",
													isUnread ? "font-semibold" : "font-medium",
												)}
											>
												{email.subject || "(No subject)"}
											</div>
											<div className="mt-0.5 truncate text-xs text-zinc-500">
												{email.text || currentAccount?.email || "—"}
											</div>
										</td>
										<td className="px-4 py-3.5">
											<div className="flex items-center gap-2.5 min-w-0">
												<span
													className={cn(
														"flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
														avatarTone(partyEmail || partyName || "x"),
													)}
												>
													{formatInitials(partyName || partyEmail)}
												</span>
												<div className="min-w-0">
													<div className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
														{partyName}
													</div>
													<div className="truncate text-xs text-zinc-500">
														{partyEmail}
													</div>
												</div>
											</div>
										</td>
										<td className="px-4 py-3.5 whitespace-nowrap text-sm font-medium text-zinc-700 dark:text-zinc-300">
											{dayjs(email.createTime).format("DD MMM YYYY")}
										</td>
										<td className="px-4 py-3.5 whitespace-nowrap">
											<Badge
												variant="outline"
												className={cn(
													isUnread &&
														"border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300",
												)}
											>
												{statusLabel}
											</Badge>
										</td>
										{mailbox !== "sent" && (
											<td className="px-4 py-3.5 text-right">
												<button
													type="button"
													onClick={(e) => handleToggleStar(e, email)}
													className="text-zinc-400 hover:text-amber-500 cursor-pointer"
													aria-label="Toggle star"
												>
													<Star
														className={cn(
															"h-4 w-4",
															email.isStar && "fill-amber-400 text-amber-400",
														)}
													/>
												</button>
											</td>
										)}
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			</div>

			{/* Centered Pagination */}
			{totalPages > 1 && (
				<div className="mt-5 flex items-center justify-center gap-1 text-sm">
					<button
						type="button"
						disabled={page <= 1}
						onClick={() => setPage((p) => Math.max(1, p - 1))}
						className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 disabled:opacity-40 cursor-pointer"
						aria-label="Previous page"
					>
						<ChevronLeft className="h-4 w-4" />
					</button>
					{Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
						<button
							key={p}
							type="button"
							onClick={() => setPage(p)}
							className={cn(
								"flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-xs font-medium transition-colors cursor-pointer",
								p === page
									? "border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-2xs"
									: "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800",
							)}
						>
							{p}
						</button>
					))}
					<button
						type="button"
						disabled={page >= totalPages}
						onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
						className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 disabled:opacity-40 cursor-pointer"
						aria-label="Next page"
					>
						<ChevronRight className="h-4 w-4" />
					</button>
				</div>
			)}
		</BasePageLayout>
	);
}
