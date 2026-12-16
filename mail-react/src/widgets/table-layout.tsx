import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

export interface TableLayoutProps {
	filters: ReactNode;
	actions?: ReactNode;
	children: ReactNode;
	className?: string;
}

export function TableLayout({
	filters,
	actions,
	children,
	className,
}: TableLayoutProps) {
	return (
		<div
			data-testid="shared-table-layout"
			className={cn("flex w-full min-w-0 flex-col gap-3", className)}
		>
			<div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-3">
				<div className="flex min-w-0 flex-wrap items-center gap-3">
					{filters}
				</div>
				{actions && (
					<div className="flex flex-wrap items-center gap-3">{actions}</div>
				)}
			</div>
			<div className="flex w-full min-w-0 flex-col gap-3">{children}</div>
		</div>
	);
}
