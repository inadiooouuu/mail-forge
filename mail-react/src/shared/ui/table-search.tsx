import { Search, X } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Input } from "@/shared/ui/input";

export interface TableSearchProps {
	searchKeyword: string;
	onChange: (query: string) => void;
	showClearButton?: boolean;
	placeholderText: string;
	className?: string;
}

export function TableSearch({
	searchKeyword,
	onChange,
	showClearButton = false,
	placeholderText,
	className,
}: TableSearchProps) {
	return (
		<div className={cn("relative", className)}>
			<Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-zinc-400" />
			<Input
				type="text"
				placeholder={placeholderText}
				value={searchKeyword}
				onChange={(e) => onChange(e.target.value)}
				className="pr-8 pl-8"
			/>
			{searchKeyword && showClearButton && (
				<X
					className="absolute top-1/2 right-2.5 size-4 -translate-y-1/2 cursor-pointer text-zinc-400 transition-colors hover:text-zinc-700 dark:hover:text-zinc-200"
					onClick={() => onChange("")}
				/>
			)}
		</div>
	);
}
