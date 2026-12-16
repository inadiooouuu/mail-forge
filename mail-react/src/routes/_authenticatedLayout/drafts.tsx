import { createFileRoute, redirect } from "@tanstack/react-router";
import dayjs from "dayjs";
import { Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useUiStore } from "@/shared/hooks/use-ui";
import { useUserStore } from "@/shared/hooks/use-user";
import { canOpenPath } from "@/shared/lib/authorization";
import { getDraftDb, type LocalDraft } from "@/shared/lib/db";
import { useT } from "@/shared/lib/i18n";
import { Button } from "@/shared/ui/button";
import { BasePageLayout } from "@/widgets/base-page-layout";

export const Route = createFileRoute("/_authenticatedLayout/drafts")({
	beforeLoad: ({ location }) => {
		if (!canOpenPath(location.pathname)) {
			throw redirect({ to: "/inbox" });
		}
	},
	component: DraftsPage,
});

function DraftsPage() {
	const t = useT();
	const userEmail = useUserStore((s) => s.user?.email);
	const openComposer = useUiStore((s) => s.openComposer);
	const composerOpen = useUiStore((s) => s.composerOpen);
	const [drafts, setDrafts] = useState<LocalDraft[]>([]);

	const loadDrafts = useCallback(async () => {
		const db = getDraftDb(userEmail);
		if (!db) return;
		const rows = await db.draft.orderBy("createTime").reverse().toArray();
		setDrafts(rows);
	}, [userEmail]);

	useEffect(() => {
		loadDrafts();
	}, [loadDrafts, composerOpen]);

	const handleDelete = async (e: React.MouseEvent, draftId?: number) => {
		e.stopPropagation();
		if (!draftId) return;
		await getDraftDb(userEmail)?.draft.delete(draftId);
		loadDrafts();
	};

	return (
		<BasePageLayout title={t("drafts")}>
			{drafts.length === 0 ? (
				<div className="py-12 text-center text-sm text-zinc-400">
					{t("noMessagesFound")}
				</div>
			) : (
				<div className="divide-y divide-zinc-100 dark:divide-zinc-800">
					{drafts.map((d) => (
						<div
							key={d.draftId}
							onClick={() =>
								openComposer({
									draftId: d.draftId,
									to: d.to,
									subject: d.subject,
									content: d.content,
								})
							}
							className="flex items-center justify-between gap-4 py-3 px-2 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900 rounded"
						>
							<div className="min-w-0 flex-1">
								<div className="truncate text-sm font-medium">
									{d.subject || "(No subject)"}
								</div>
								<div className="truncate text-xs text-zinc-400">
									To: {d.to || "-"} · {d.text}
								</div>
							</div>
							<div className="flex items-center gap-3 shrink-0">
								<span className="text-xs text-zinc-400">
									{dayjs(d.createTime).format("MM-DD HH:mm")}
								</span>
								<Button
									variant="ghost"
									size="icon"
									className="h-7 w-7 text-red-500"
									onClick={(e) => handleDelete(e, d.draftId)}
								>
									<Trash2 className="h-4 w-4" />
								</Button>
							</div>
						</div>
					))}
				</div>
			)}
		</BasePageLayout>
	);
}
