import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import dayjs from "dayjs";
import {
	ArrowLeft,
	Forward,
	MoreVertical,
	Reply,
	Search,
	Star,
	Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { emailDelete, emailList, emailRead } from "@/entities/emails";
import { starAdd, starCancel, starList } from "@/entities/stars";
import { ShadowHtmlViewer } from "@/features/emails/shadow-html-viewer";
import { useAccountStore } from "@/shared/hooks/use-account";
import { useEmailStore } from "@/shared/hooks/use-email-store";
import { useUiStore } from "@/shared/hooks/use-ui";
import { useT } from "@/shared/lib/i18n";
import { AuthPermissionCheck } from "@/shared/lib/perm";
import { cn, formatInitials, recipientLabel } from "@/shared/lib/utils";
import type { Email } from "@/shared/types/models";
import { Button } from "@/shared/ui/button";
import { BasePageLayout } from "@/widgets/base-page-layout";

export const Route = createFileRoute("/_authenticatedLayout/$mailbox/messages")(
	{
		component: MessageDetailPage,
	},
);

function MessageDetailPage() {
	const t = useT();
	const openComposer = useUiStore((s) => s.openComposer);
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { mailbox } = Route.useParams();
	const currentAccountId = useAccountStore((s) => s.currentAccountId);
	const currentAccount = useAccountStore((s) => s.currentAccount);
	const contentData = useEmailStore((s) => s.contentData);
	const setContentData = useEmailStore((s) => s.setContentData);
	const toContentEmail = useEmailStore((s) => s.toContentEmail);
	const markDetailRead = useEmailStore((s) => s.markDetailRead);
	const email = contentData.email;

	const [filterText, setFilterText] = useState("");

	const backPath =
		mailbox === "starred"
			? "/starred"
			: mailbox === "sent"
				? "/sent"
				: mailbox === "all-mail"
					? "/all-mail"
					: "/inbox";

	const { data: list = [] } = useQuery({
		queryKey: ["emails", mailbox, currentAccountId, currentAccount?.allReceive],
		enabled: mailbox === "starred" || currentAccountId > 0,
		queryFn: async () => {
			if (mailbox === "starred") {
				const res = await starList(0, 50, 0);
				return res.list ?? [];
			}
			const res = await emailList({
				accountId: currentAccountId,
				allReceive: currentAccount?.allReceive ?? 0,
				emailId: 0,
				timeSort: 0,
				size: 50,
				type: mailbox === "sent" ? 1 : 0,
				full: 0,
			});
			return res.list ?? [];
		},
	});

	const filteredList = filterText.trim()
		? list.filter((item) => {
				const q = filterText.toLowerCase();
				return (
					item.subject?.toLowerCase().includes(q) ||
					item.name?.toLowerCase().includes(q) ||
					item.sendEmail?.toLowerCase().includes(q) ||
					item.recipient?.toLowerCase().includes(q)
				);
			})
		: list;

	const handleSelectEmail = (item: Email) => {
		const resolved = toContentEmail(item);
		if (item.unread === 0) {
			emailRead([item.emailId]).catch(() => {});
			markDetailRead(item.emailId);
		}
		setContentData({
			email: { ...resolved, unread: 1 },
			delType: "logic",
			showStar: mailbox !== "sent",
			showReply: mailbox !== "sent",
			showUnread: mailbox !== "sent",
		});
	};

	if (!email) {
		return (
			<BasePageLayout className="w-full">
				<Button variant="outline" onClick={() => navigate({ to: backPath })}>
					<ArrowLeft className="h-4 w-4" /> Back
				</Button>
				<p className="mt-4 text-sm text-muted-foreground">
					{t("noMessagesFound")}
				</p>
			</BasePageLayout>
		);
	}

	const handleToggleStar = async () => {
		if (email.isStar) {
			await starCancel(email.emailId);
			setContentData({ email: { ...email, isStar: 0 } });
		} else {
			await starAdd(email.emailId);
			setContentData({ email: { ...email, isStar: 1 } });
		}
		queryClient.invalidateQueries({ queryKey: ["emails"] });
	};

	const handleDelete = async () => {
		await emailDelete([email.emailId]);
		toast.success("Deleted");
		queryClient.invalidateQueries({ queryKey: ["emails"] });
		navigate({ to: backPath });
	};

	const mailboxTabs = [
		{ id: "inbox", label: t("inbox"), to: "/inbox" as const },
		{ id: "sent", label: t("sent"), to: "/sent" as const },
		{ id: "starred", label: t("starred"), to: "/starred" as const },
	];

	const pageTitle =
		mailbox === "sent"
			? t("sent")
			: mailbox === "starred"
				? t("starred")
				: "Messages";

	return (
		<BasePageLayout
			title={
				<>
					{pageTitle}{" "}
					<span className="font-normal text-muted-foreground">
						({list.length || 1})
					</span>
				</>
			}
			className="w-full"
		>
			{/* Top Actions */}
			<div className="flex items-center justify-between gap-4">
				<Button
					variant="outline"
					size="icon"
					className="md:hidden"
					onClick={() => navigate({ to: backPath })}
					aria-label="Back"
				>
					<ArrowLeft className="h-4 w-4" />
				</Button>
			</div>

			{/* Segmented Tabs Bar */}
			<div className="mt-5 flex items-center gap-1 rounded-xl bg-zinc-100/80 dark:bg-zinc-900 p-1">
				{mailboxTabs.map((tab) => {
					const active = mailbox === tab.id;
					return (
						<button
							key={tab.id}
							type="button"
							onClick={() => navigate({ to: tab.to })}
							className={cn(
								"flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors cursor-pointer",
								active
									? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-medium shadow-2xs"
									: "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200",
							)}
						>
							<span>{tab.label}</span>
							{active && (
								<span className="text-xs text-zinc-400 tabular-nums">
									{String(list.length).padStart(2, "0")}
								</span>
							)}
						</button>
					);
				})}
			</div>

			{/* Split Pane */}
			<div className="mt-5 flex flex-1 min-h-0 gap-6">
				{/* Left Column: Compact Message Cards */}
				<div className="hidden md:flex md:w-80 lg:w-96 shrink-0 flex-col gap-3 min-h-0">
					<div className="relative">
						<Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
						<input
							value={filterText}
							onChange={(e) => setFilterText(e.target.value)}
							placeholder={t("search")}
							className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-9 pr-12 text-sm placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-300"
						/>
						<span className="pointer-events-none absolute right-2.5 top-2 rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-1.5 py-0.5 text-[11px] font-medium text-zinc-400">
							⌘K
						</span>
					</div>

					<div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
						{filteredList.map((item) => {
							const active = item.emailId === email.emailId;
							const recipient = recipientLabel(item.recipient);
							const partyName =
								mailbox === "sent" ? recipient : item.name || item.sendEmail;
							const partyEmail =
								mailbox === "sent" ? recipient : item.sendEmail;

							return (
								<button
									type="button"
									key={item.emailId}
									onClick={() => handleSelectEmail(item)}
									className={cn(
										"flex w-full text-left items-center justify-between gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors",
										active
											? "border-zinc-200/80 dark:border-zinc-700 bg-zinc-50/90 dark:bg-zinc-900"
											: "border-transparent hover:bg-zinc-50 dark:hover:bg-zinc-900/50",
									)}
								>
									<div className="flex items-center gap-3 min-w-0">
										<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300 text-xs font-semibold">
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
									<MoreVertical className="h-4 w-4 shrink-0 text-zinc-400" />
								</button>
							);
						})}
					</div>
				</div>

				{/* Right Column: Message Reader */}
				<div className="flex flex-1 flex-col min-w-0 md:border-l md:border-zinc-200/80 dark:md:border-zinc-800 md:pl-6 overflow-y-auto">
					{/* From / To Chip Rows + Actions */}
					<div className="flex items-start justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-4">
						<div className="space-y-2.5 min-w-0">
							<div className="flex items-center gap-3 flex-wrap">
								<span className="w-12 shrink-0 text-sm text-zinc-500">
									From:
								</span>
								<span className="inline-flex items-center gap-2 rounded-full bg-zinc-100 dark:bg-zinc-800 pl-1 pr-3 py-0.5 text-xs text-zinc-800 dark:text-zinc-200">
									<span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-100 text-rose-700 text-[10px] font-semibold">
										{formatInitials(email.name || email.sendEmail)}
									</span>
									<span className="font-medium">{email.name || "Sender"}</span>
									<span className="text-zinc-500">({email.sendEmail})</span>
								</span>
							</div>

							<div className="flex items-center gap-3 flex-wrap">
								<span className="w-12 shrink-0 text-sm text-zinc-500">To:</span>
								<span className="inline-flex items-center gap-2 rounded-full bg-zinc-100 dark:bg-zinc-800 pl-1 pr-3 py-0.5 text-xs text-zinc-800 dark:text-zinc-200">
									<span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-100 text-sky-700 text-[10px] font-semibold">
										{formatInitials(recipientLabel(email.recipient))}
									</span>
									<span className="text-zinc-700 dark:text-zinc-300">
										{recipientLabel(email.recipient)}
									</span>
								</span>
							</div>
						</div>

						<div className="flex items-center gap-1 shrink-0">
							{contentData.showStar && (
								<Button
									variant="ghost"
									size="icon"
									onClick={handleToggleStar}
									aria-label="Star"
								>
									<Star
										className={cn(
											"h-4 w-4",
											email.isStar && "fill-amber-400 text-amber-400",
										)}
									/>
								</Button>
							)}
							{contentData.showReply && (
								<AuthPermissionCheck module="email" rule="send">
									<Button
										variant="ghost"
										size="icon"
										onClick={() =>
											openComposer({
												to: email.sendEmail,
												subject: `Re: ${email.subject}`,
											})
										}
										title={t("reply")}
									>
										<Reply className="h-4 w-4" />
									</Button>
									<Button
										variant="ghost"
										size="icon"
										onClick={() =>
											openComposer({
												subject: `Fwd: ${email.subject}`,
												content: email.text,
											})
										}
										title={t("forward")}
									>
										<Forward className="h-4 w-4" />
									</Button>
								</AuthPermissionCheck>
							)}
							<Button
								variant="ghost"
								size="icon"
								className="text-red-600"
								onClick={handleDelete}
								aria-label={t("delete")}
							>
								<Trash2 className="h-4 w-4" />
							</Button>
						</div>
					</div>

					{/* Subject & Timestamp */}
					<div className="pt-5">
						<h2 className="text-base font-medium text-zinc-900 dark:text-zinc-100">
							{email.subject || "(No subject)"}
						</h2>
						<p className="mt-1 text-xs text-zinc-400">
							{dayjs(email.createTime).format("DD MMM YYYY, HH:mm")}
						</p>
					</div>

					{/* Body */}
					<div className="py-5 flex-1 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
						{email.content ? (
							<ShadowHtmlViewer html={email.content} />
						) : (
							<pre className="whitespace-pre-wrap font-sans">{email.text}</pre>
						)}
					</div>
				</div>
			</div>
		</BasePageLayout>
	);
}
