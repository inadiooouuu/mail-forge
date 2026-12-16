import { ChevronDown, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { cn } from "@/shared/lib/utils";

export interface SettingsSectionProps {
	title: string;
	description: string;
	icon?: ReactNode;
	children: ReactNode;
	defaultExpanded?: boolean;
}

// GitLab-style collapsible settings section. Body mounts only after first expand.
export function SettingsSection({
	title,
	description,
	icon,
	children,
	defaultExpanded = false,
}: SettingsSectionProps) {
	const [expanded, setExpanded] = useState(defaultExpanded);
	const [hasOpened, setHasOpened] = useState(defaultExpanded);

	return (
		<div className="border-b py-2 last:border-b-0">
			<div className="flex flex-1 items-start justify-between gap-4 rounded-md py-4 text-left text-sm font-medium transition-all outline-none">
				{icon && <span className="mt-0.5 shrink-0 text-zinc-500">{icon}</span>}
				<div className="flex-1 text-left">
					<h3 className="text-xl font-medium text-foreground">{title}</h3>
					<p className="mt-1 text-sm text-muted-foreground">{description}</p>
				</div>
				<button
					type="button"
					onClick={() => {
						const next = !expanded;
						setExpanded(next);
						if (next) setHasOpened(true);
					}}
					className={cn(
						"mt-1 inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-input bg-background px-3 text-xs font-medium shadow-2xs transition-colors hover:bg-accent",
					)}
				>
					{expanded ? (
						<ChevronDown className="size-3.5" />
					) : (
						<ChevronRight className="size-3.5" />
					)}
					{expanded ? "Collapse" : "Expand"}
				</button>
			</div>
			{expanded && hasOpened && (
				<div className="space-y-4 border-t px-2 pt-5 pb-0">{children}</div>
			)}
		</div>
	);
}
