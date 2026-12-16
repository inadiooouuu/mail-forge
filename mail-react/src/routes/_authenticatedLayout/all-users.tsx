import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Eye, Trash2 } from "lucide-react";
import { useState } from "react";
import { userDelete, userList, userSetStatus } from "@/entities/users";
import { useApplyViewAs } from "@/shared/hooks/use-view-as";
import { canOpenPath } from "@/shared/lib/authorization";
import { useT } from "@/shared/lib/i18n";
import { useHasPerm } from "@/shared/lib/perm";
import type { User } from "@/shared/types/models";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Table, type TableColumn } from "@/shared/ui/table";
import { TablePagination } from "@/shared/ui/table-pagination";
import { TableSearch } from "@/shared/ui/table-search";
import { BasePageLayout } from "@/widgets/base-page-layout";
import { TableLayout } from "@/widgets/table-layout";

export const Route = createFileRoute("/_authenticatedLayout/all-users")({
	beforeLoad: ({ location }) => {
		if (!canOpenPath(location.pathname)) {
			throw redirect({ to: "/inbox" });
		}
	},
	component: AllUsersPage,
});

const PAGE_SIZE = 30;

function AllUsersPage() {
	const t = useT();
	const queryClient = useQueryClient();
	const [email, setEmail] = useState("");
	const [page, setPage] = useState(1);
	const canEdit = useHasPerm(["user:set-status", "user:delete"]);
	const applyViewAs = useApplyViewAs();

	const { data, isLoading } = useQuery({
		queryKey: ["admin-users", email, page],
		queryFn: () =>
			userList({ num: page, size: PAGE_SIZE, email: email || undefined }),
	});

	const users = data?.list ?? [];

	const viewAs = (user: User) => {
		void applyViewAs(user);
	};

	const columns: Array<TableColumn<User>> = [
		{
			header: "Email",
			accessor: "email",
			render: (value, user) => (
				<div className="min-w-0">
					<div className="truncate font-medium">{String(value)}</div>
					{user.name && (
						<div className="truncate text-xs text-zinc-400">{user.name}</div>
					)}
				</div>
			),
		},
		{
			header: "Role",
			accessor: "role",
			width: 140,
			render: (_, user) => <Badge>{user.role?.name ?? "-"}</Badge>,
		},
		{
			header: "Status",
			accessor: "status",
			width: 110,
			render: (value, user) =>
				canEdit ? (
					<button
						type="button"
						onClick={async () => {
							await userSetStatus({
								userId: user.userId,
								status: user.status === 0 ? 1 : 0,
							});
							queryClient.invalidateQueries({ queryKey: ["admin-users"] });
						}}
						className="cursor-pointer text-xs underline"
					>
						{value === 0 ? "Active" : "Disabled"}
					</button>
				) : (
					<span className="text-xs">{value === 0 ? "Active" : "Disabled"}</span>
				),
		},
		{
			header: "Actions",
			accessor: "userId",
			width: 110,
			render: (_, user) => (
				<div className="flex items-center gap-1">
					<Button
						variant="ghost"
						size="icon"
						className="h-7 w-7"
						title="View as user"
						onClick={() => viewAs(user)}
					>
						<Eye className="h-4 w-4" />
					</Button>
					<Button
						variant="ghost"
						size="icon"
						className="h-7 w-7"
						title={t("delete")}
						onClick={async () => {
							await userDelete([user.userId]);
							queryClient.invalidateQueries({ queryKey: ["admin-users"] });
						}}
					>
						<Trash2 className="h-4 w-4 text-red-500" />
					</Button>
				</div>
			),
		},
	];

	return (
		<BasePageLayout title={t("allUsers")} className="w-full">
			<TableLayout
				filters={
					<TableSearch
						searchKeyword={email}
						onChange={(value) => {
							setEmail(value);
							setPage(1);
						}}
						showClearButton
						placeholderText="Filter by email"
						className="w-64"
					/>
				}
			>
				<Table
					columns={columns}
					data={users}
					loading={isLoading}
					rowKey="userId"
					emptyMessage="No users found"
					maxHeight="65vh"
				/>
				<TablePagination
					page={page}
					pageSize={PAGE_SIZE}
					total={data?.total ?? 0}
					onPageChange={setPage}
				/>
			</TableLayout>
		</BasePageLayout>
	);
}
