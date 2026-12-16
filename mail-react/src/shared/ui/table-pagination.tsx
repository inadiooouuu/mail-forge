import { cn } from "@/shared/lib/utils";

export interface TablePaginationProps {
	page: number;
	pageSize: number;
	total: number;
	onPageChange: (page: number) => void;
	disabled?: boolean;
	className?: string;
}

export function TablePagination({
	page,
	pageSize,
	total,
	onPageChange,
	disabled,
	className,
}: TablePaginationProps) {
	const totalPages = Math.max(1, Math.ceil(total / pageSize));
	const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
	const end = Math.min(page * pageSize, total);

	return (
		<div
			className={cn(
				"flex flex-col items-center justify-between gap-3 text-sm text-zinc-500 lg:flex-row",
				className,
			)}
		>
			<span>
				Showing {start} to {end} of {total} entries
			</span>
			<div className="flex items-center gap-1">
				<button
					type="button"
					onClick={() => onPageChange(page - 1)}
					disabled={disabled || page <= 1}
					className="h-8 cursor-pointer rounded-md border border-zinc-200 px-2 text-xs disabled:opacity-40 dark:border-zinc-700"
				>
					Prev
				</button>
				<span className="px-2 text-xs tabular-nums">
					{page} / {totalPages}
				</span>
				<button
					type="button"
					onClick={() => onPageChange(page + 1)}
					disabled={disabled || page >= totalPages}
					className="h-8 cursor-pointer rounded-md border border-zinc-200 px-2 text-xs disabled:opacity-40 dark:border-zinc-700"
				>
					Next
				</button>
			</div>
		</div>
	);
}
