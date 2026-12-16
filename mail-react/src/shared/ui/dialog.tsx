import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { cn } from "@/shared/lib/utils";

export interface DialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description?: string;
	children: ReactNode;
	className?: string;
}

export function Dialog({
	open,
	onOpenChange,
	title,
	description,
	children,
	className,
}: DialogProps) {
	const [mounted, setMounted] = useState(open);
	const state = open ? "open" : "closed";

	useEffect(() => {
		if (open) {
			setMounted(true);
			return;
		}
		const timer = setTimeout(() => setMounted(false), 200);
		return () => clearTimeout(timer);
	}, [open]);

	useEffect(() => {
		if (!open) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") onOpenChange(false);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [open, onOpenChange]);

	return (
		<div
			data-state={state}
			className={cn(
				"fixed inset-0 z-[100] items-center justify-center p-4",
				mounted ? "flex" : "hidden",
				!open && "pointer-events-none",
			)}
		>
			<div
				data-state={state}
				className="fixed inset-0 z-0 bg-black/50 backdrop-blur-[1px] duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
				onClick={() => onOpenChange(false)}
				aria-hidden="true"
			/>
			<div
				data-state={state}
				role="dialog"
				aria-modal="true"
				aria-label={title}
				aria-hidden={!open}
				className={cn(
					"relative z-10 w-full max-w-md rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 shadow-xl duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
					className,
				)}
			>
				<div className="flex items-start justify-between gap-4 mb-4">
					<div>
						<h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
							{title}
						</h3>
						{description && (
							<p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
								{description}
							</p>
						)}
					</div>
					<button
						type="button"
						onClick={() => onOpenChange(false)}
						className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
						aria-label="Close"
					>
						<X className="h-4 w-4" />
					</button>
				</div>
				{children}
			</div>
		</div>
	);
}
