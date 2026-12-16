import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { emailDelete, emailList, emailRead } from "@/entities/emails";
import { starAdd, starCancel, starList } from "@/entities/stars";
import { useAccountStore } from "@/shared/hooks/use-account";
import { useEmailStore } from "@/shared/hooks/use-email-store";
import { useUiStore } from "@/shared/hooks/use-ui";
import type { Email } from "@/shared/types/models";
import { MailDetailPanel } from "./components/mail-detail-panel";
import { MailListPanel } from "./components/mail-list-panel";

interface EmailListViewProps {
	mailbox: "inbox" | "sent" | "starred";
}

export function EmailListView({ mailbox }: EmailListViewProps) {
	const queryClient = useQueryClient();
	const currentAccountId = useAccountStore((s) => s.currentAccountId);
	const currentAccount = useAccountStore((s) => s.currentAccount);
	const searchParams = useEmailStore((s) => s.searchParams);
	const setSearchParams = useEmailStore((s) => s.setSearchParams);
	const applyFullList = useEmailStore((s) => s.applyFullList);
	const detailMap = useEmailStore((s) => s.detailMap);
	const markDetailRead = useEmailStore((s) => s.markDetailRead);
	const openComposer = useUiStore((s) => s.openComposer);

	const [selectedId, setSelectedId] = useState<number | null>(null);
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

	// biome-ignore lint/correctness/useExhaustiveDependencies: reset selection when mailbox/account/search changes
	useEffect(() => {
		setSelectedId(null);
	}, [mailbox, currentAccountId, searchParams]);

	// Auto-select the first row when nothing is selected (or the selection left the list).
	useEffect(() => {
		if (list.length === 0) return;
		if (selectedId === null || !list.some((e) => e.emailId === selectedId)) {
			setSelectedId(list[0].emailId);
		}
	}, [list, selectedId]);

	// Debounced search: push the typed text into the store after a short pause.
	useEffect(() => {
		const handle = setTimeout(() => {
			const next = searchText.trim();
			if (next !== useEmailStore.getState().searchParams.text) {
				setSearchParams({ text: next });
			}
		}, 300);
		return () => clearTimeout(handle);
	}, [searchText, setSearchParams]);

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

	const selectedIndex = useMemo(
		() => list.findIndex((e) => e.emailId === selectedId),
		[list, selectedId],
	);
	const selectedRow: Email | null =
		selectedIndex >= 0 ? list[selectedIndex] : null;
	// Prefer the full detail (content + attachments); fall back to the list row while fetching.
	const detail: Email | null = selectedRow
		? (detailMap[selectedRow.emailId] ?? selectedRow)
		: null;

	const handleSelect = (id: number) => {
		setSelectedId(id);
		const row = list.find((e) => e.emailId === id);
		if (row && row.unread === 0) {
			emailRead([id]).catch(() => {});
			markDetailRead(id);
		}
	};

	const handleToggleStar = async (email: Email) => {
		if (email.isStar) {
			await starCancel(email.emailId);
		} else {
			await starAdd(email.emailId);
		}
		queryClient.invalidateQueries({ queryKey: ["emails"] });
	};

	const handleDelete = async (email: Email) => {
		const index = list.findIndex((e) => e.emailId === email.emailId);
		const next = list[index + 1] ?? list[index - 1];
		await emailDelete([email.emailId]);
		setSelectedId(next && next.emailId !== email.emailId ? next.emailId : null);
		queryClient.invalidateQueries({ queryKey: ["emails"] });
	};

	const goTo = (offset: number) => {
		const target = list[selectedIndex + offset];
		if (target) handleSelect(target.emailId);
	};

	return (
		<div className="flex h-[calc(100svh-4rem-4.5rem)] min-h-[480px] w-full overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
			<div className="flex h-full w-full">
				<MailListPanel
					mailbox={mailbox}
					rows={list}
					selectedId={selectedId}
					onSelect={handleSelect}
					onToggleStar={handleToggleStar}
					onDelete={handleDelete}
					searchText={searchText}
					onSearchChange={setSearchText}
					onRefresh={() => refetch()}
					isFetching={isFetching}
				/>
				<MailDetailPanel
					email={detail}
					mailbox={mailbox}
					index={selectedIndex}
					total={list.length}
					onPrev={() => goTo(-1)}
					onNext={() => goTo(1)}
					onToggleStar={() => selectedRow && handleToggleStar(selectedRow)}
					onDelete={() => selectedRow && handleDelete(selectedRow)}
					onReply={() =>
						detail &&
						openComposer({
							to: detail.sendEmail,
							subject: `Re: ${detail.subject}`,
						})
					}
				/>
			</div>
		</div>
	);
}
