import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Skeleton } from "@/shared/ui/skeleton";

interface KpiCardProps {
	title: string;
	icon: LucideIcon;
	month?: string;
	value: ReactNode;
	isLoading?: boolean;
	children?: ReactNode;
	visual?: ReactNode;
	testId?: string;
}

export function KpiCard({
	title,
	icon: Icon,
	month,
	value,
	isLoading = false,
	children,
	visual,
	testId,
}: KpiCardProps) {
	return (
		<div
			data-testid={testId}
			className="flex flex-col gap-4 rounded-md border bg-card p-5"
		>
			<div className="flex items-center justify-between gap-2">
				<div className="flex items-center gap-2">
					<span className="flex size-7 items-center justify-center rounded-full bg-muted">
						<Icon className="size-4 text-muted-foreground" />
					</span>
					<span className="text-lg font-medium">{title}</span>
				</div>
				{month && (
					<span className="text-sm text-muted-foreground">{month}</span>
				)}
			</div>
			<div className="flex flex-1 items-stretch justify-between gap-4">
				<div className="flex min-w-0 flex-col gap-3">
					{isLoading ? (
						<>
							<Skeleton className="h-8 w-28" />
							<Skeleton className="h-4 w-36" />
						</>
					) : (
						<>
							<span className="text-4xl font-medium">{value}</span>
							<div className="mt-auto">{children}</div>
						</>
					)}
				</div>
				<div className="self-end">
					{isLoading ? <Skeleton className="h-10 w-20" /> : visual}
				</div>
			</div>
		</div>
	);
}
