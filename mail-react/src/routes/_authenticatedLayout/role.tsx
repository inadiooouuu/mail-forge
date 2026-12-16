import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { roleDelete, roleRoleList, roleSetDef } from "@/entities/roles";
import { canOpenPath } from "@/shared/lib/authorization";
import { useT } from "@/shared/lib/i18n";
import type { Role } from "@/shared/types/models";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Table, type TableColumn } from "@/shared/ui/table";
import { BasePageLayout } from "@/widgets/base-page-layout";

export const Route = createFileRoute("/_authenticatedLayout/role")({
	beforeLoad: ({ location }) => {
		if (!canOpenPath(location.pathname)) {
			throw redirect({ to: "/inbox" });
		}
	},
	component: RolePage,
});

function RolePage() {
	const t = useT();
	const queryClient = useQueryClient();
	const { data: roles = [], isLoading } = useQuery({
		queryKey: ["roles"],
		queryFn: roleRoleList,
	});

	const columns: Array<TableColumn<Role>> = [
		{
			header: "Name",
			accessor: "name",
			render: (_, role) => (
				<div className="flex items-center gap-2">
					<span className="font-medium">{role.name}</span>
					{role.isDefault === 1 && <Badge>Default</Badge>}
				</div>
			),
		},
		{
			header: "Send",
			accessor: "sendCount",
			width: 140,
			render: (_, role) => (
				<span className="text-xs text-zinc-500">
					{role.sendType === "count"
						? `${role.sendCount} total`
						: role.sendType}
				</span>
			),
		},
		{
			header: "Actions",
			accessor: "roleId",
			width: 180,
			render: (_, r) => (
				<div className="flex items-center gap-2">
					{r.isDefault !== 1 && (
						<Button
							variant="outline"
							size="sm"
							onClick={async () => {
								await roleSetDef(r.roleId);
								queryClient.invalidateQueries({ queryKey: ["roles"] });
							}}
						>
							Set Default
						</Button>
					)}
					<Button
						variant="ghost"
						size="icon"
						className="h-7 w-7"
						aria-label="Delete role"
						onClick={async () => {
							await roleDelete(r.roleId);
							queryClient.invalidateQueries({ queryKey: ["roles"] });
						}}
					>
						<Trash2 className="h-4 w-4 text-red-500" />
					</Button>
				</div>
			),
		},
	];

	return (
		<BasePageLayout title={t("permissions")} className="w-full">
			<Table
				columns={columns}
				data={roles}
				loading={isLoading}
				rowKey="roleId"
				emptyMessage="No roles found"
			/>
		</BasePageLayout>
	);
}
