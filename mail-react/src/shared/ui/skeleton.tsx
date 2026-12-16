import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/utils";

export function Skeleton({ className, ...props }: ComponentProps<"div">) {
	return (
		<div
			data-slot="skeleton"
			className={cn(
				"animate-pulse rounded-lg bg-neutral-200 dark:bg-neutral-100/20",
				className,
			)}
			{...props}
		/>
	);
}
