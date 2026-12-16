import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import {
	regKeyClearNotUse,
	regKeyDelete,
	regKeyList,
} from "@/entities/reg-keys";
import { canOpenPath } from "@/shared/lib/authorization";
import { useT } from "@/shared/lib/i18n";
import { Button } from "@/shared/ui/button";
import { Table, type TableColumn } from "@/shared/ui/table";
import { BasePageLayout } from "@/widgets/base-page-layout";
import { TableLayout } from "@/widgets/table-layout";

export const Route = createFileRoute("/_authenticatedLayout/invite-code")({
	beforeLoad: ({ location }) => {
		if (!canOpenPath(location.pathname)) {
			throw redirect({ to: "/inbox" });
		}
	},
	component: InviteCodePage,
});

interface RegKey {
	regKeyId: number;
	code: string;
	count: number;
}

function InviteCodePage() {
	const t = useT();
	const queryClient = useQueryClient();
	const { data, isLoading } = useQuery({
		queryKey: ["reg-keys"],
		queryFn: () => regKeyList({ num: 1, size: 30 }),
	});

	const list = (data?.list ?? []) as RegKey[];

	const columns: Array<TableColumn<RegKey>> = [
		{
			header: "Code",
			accessor: "code",
			render: (value) => (
				<span className="font-mono font-medium">{String(value)}</span>
			),
		},
		{
			header: "Remaining",
			accessor: "count",
			width: 140,
			render: (value) => (
				<span className="text-xs text-zinc-500">{String(value)}</span>
			),
		},
		{
			header: "Actions",
			accessor: "regKeyId",
			width: 80,
			render: (_, k) => (
				<Button
					variant="ghost"
					size="icon"
					className="h-7 w-7"
					aria-label="Delete invite code"
					onClick={async () => {
						await regKeyDelete([k.regKeyId]);
						queryClient.invalidateQueries({ queryKey: ["reg-keys"] });
					}}
				>
					<Trash2 className="h-4 w-4 text-red-500" />
				</Button>
			),
		},
	];

	return (
		<BasePageLayout title={t("inviteCode")} className="w-full">
			<TableLayout
				filters={
					<span className="text-sm text-zinc-500">
						{t("inviteCode")} ({list.length})
					</span>
				}
				actions={
					<Button
						variant="outline"
						size="sm"
						onClick={async () => {
							await regKeyClearNotUse();
							queryClient.invalidateQueries({ queryKey: ["reg-keys"] });
						}}
					>
						Clear Unused
					</Button>
				}
			>
				<Table
					columns={columns}
					data={list}
					loading={isLoading}
					rowKey="regKeyId"
					emptyMessage="No invite codes"
				/>
			</TableLayout>
		</BasePageLayout>
	);
}
