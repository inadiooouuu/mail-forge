import { cn } from "@/shared/lib/utils";

export interface TabOption<T extends string> {
	value: T;
	label: string;
}

export function TabsList<T extends string>({
	options,
	value,
	onChange,
	className,
}: {
	options: ReadonlyArray<TabOption<T>>;
	value: T;
	onChange: (value: T) => void;
	className?: string;
}) {
	return (
		<div
			role="tablist"
			className={cn(
				"inline-flex h-10 items-center rounded-full bg-zinc-100 dark:bg-zinc-900 p-1 text-zinc-500 dark:text-zinc-400",
				className,
			)}
		>
			{options.map((opt) => {
				const active = opt.value === value;
				return (
					<button
						key={opt.value}
						type="button"
						role="tab"
						aria-selected={active}
						onClick={() => onChange(opt.value)}
						className={cn(
							"inline-flex items-center justify-center whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-all cursor-pointer",
							active
								? "bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 shadow-2xs"
								: "hover:text-zinc-900 dark:hover:text-zinc-100",
						)}
					>
						{opt.label}
					</button>
				);
			})}
		</div>
	);
}
