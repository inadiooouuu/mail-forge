import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/utils";

export interface SettingsSectionLabelProps extends ComponentProps<"div"> {
	title: string;
	description?: string;
}

export function SettingsSectionLabel({
	title,
	description,
	className,
	...rest
}: SettingsSectionLabelProps) {
	return (
		<div className={cn("mb-6", className)} {...rest}>
			<h2 className="text-base font-medium text-zinc-900 dark:text-zinc-100">
				{title}
			</h2>
			{description && (
				<p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
					{description}
				</p>
			)}
		</div>
	);
}
