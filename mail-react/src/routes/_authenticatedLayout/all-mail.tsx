import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import dayjs from "dayjs";
import { Trash2 } from "lucide-react";
import { useEffect } from "react";
import { allEmailDelete, allEmailList } from "@/entities/all-emails";
import { useEmailStore } from "@/shared/hooks/use-email-store";
import { useSettingStore } from "@/shared/hooks/use-setting";
import { canOpenPath } from "@/shared/lib/authorization";
import { useT } from "@/shared/lib/i18n";
import { allEmailWs, isAutoRefreshEnabled } from "@/shared/lib/ws-client";
import { Button } from "@/shared/ui/button";
import { BasePageLayout } from "@/widgets/base-page-layout";

export const Route = createFileRoute("/_authenticatedLayout/all-mail")({
	beforeLoad: ({ location }) => {
		if (!canOpenPath(location.pathname)) {
			throw redirect({ to: "/inbox" });
		}
	},
	component: AllMailPage,
});

function AllMailPage() {
	const t = useT();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const autoRefresh = useSettingStore((s) => s.settings.autoRefresh);
	const setContentData = useEmailStore((s) => s.setContentData);

	const { data, isLoading } = useQuery({
		queryKey: ["all-emails"],
		queryFn: () => allEmailList({ emailId: 0, size: 30, timeSort: 0 }),
	});

	useEffect(() => {
		allEmailWs.start({
			isEnabled: () => isAutoRefreshEnabled(autoRefresh),
			onMessage: () =>
				queryClient.invalidateQueries({ queryKey: ["all-emails"] }),
			onReconnect: () =>
				queryClient.invalidateQueries({ queryKey: ["all-emails"] }),
		});
		return () => allEmailWs.stop();
	}, [autoRefresh, queryClient]);

	const list = data?.list ?? [];

	return (
		<BasePageLayout title={t("allMail")}>
			{isLoading ? (
				<div className="text-sm text-zinc-400">Loading...</div>
			) : (
				<div className="divide-y divide-zinc-100 dark:divide-zinc-800">
					{list.map((email) => (
						<div
							key={email.emailId}
							onClick={() => {
								setContentData({
									email,
									delType: "physics",
									showStar: false,
									showReply: false,
									showUnread: false,
								});
								navigate({
									to: "/$mailbox/messages",
									params: { mailbox: "all-mail" },
								});
							}}
							className="flex items-center justify-between gap-3 py-2.5 px-2 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900 rounded"
						>
							<div className="min-w-0 flex-1">
								<div className="truncate text-sm font-medium">
									{email.subject || "(No subject)"}
								</div>
								<div className="truncate text-xs text-zinc-400">
									{email.sendEmail} → {email.recipient}
								</div>
							</div>
							<div className="flex items-center gap-2 shrink-0">
								<span className="text-xs text-zinc-400">
									{dayjs(email.createTime).format("MM-DD HH:mm")}
								</span>
								<Button
									variant="ghost"
									size="icon"
									className="h-7 w-7 text-red-500"
									onClick={async (e) => {
										e.stopPropagation();
										await allEmailDelete([email.emailId]);
										queryClient.invalidateQueries({ queryKey: ["all-emails"] });
									}}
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
