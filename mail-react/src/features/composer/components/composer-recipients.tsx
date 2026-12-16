import { X } from "lucide-react";
import { type KeyboardEvent, useState } from "react";

interface ComposerRecipientsProps {
	label: string;
	values: string[];
	onChange: (values: string[]) => void;
	placeholder?: string;
}

export function ComposerRecipients({
	label,
	values,
	onChange,
	placeholder,
}: ComposerRecipientsProps) {
	const [input, setInput] = useState("");

	const commit = (raw: string) => {
		const address = raw.trim();
		if (!address) return;
		if (values.some((v) => v.toLowerCase() === address.toLowerCase())) return;
		onChange([...values, address]);
	};

	const commitInput = () => {
		commit(input);
		setInput("");
	};

	const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "Enter" || e.key === "," || e.key === " ") {
			e.preventDefault();
			commitInput();
			return;
		}
		if (e.key === "Backspace" && !input && values.length > 0) {
			onChange(values.slice(0, -1));
		}
	};

	const removeAt = (index: number) => {
		onChange(values.filter((_, i) => i !== index));
	};

	return (
		<div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
			<span className="text-[13px] font-medium text-zinc-600 dark:text-zinc-300">
				{label}
			</span>
			{values.map((address, index) => (
				<span
					key={address}
					className="inline-flex max-w-full items-center gap-1 rounded-full border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-2 py-0.5 text-[13px] text-zinc-800 dark:text-zinc-100"
				>
					<span className="truncate">{address}</span>
					<button
						type="button"
						aria-label={`Remove ${address}`}
						onClick={() => removeAt(index)}
						className="cursor-pointer text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
					>
						<X className="h-3 w-3" />
					</button>
				</span>
			))}
			<input
				type="text"
				value={input}
				onChange={(e) => setInput(e.target.value)}
				onKeyDown={handleKeyDown}
				onBlur={commitInput}
				placeholder={values.length === 0 ? placeholder : undefined}
				className="min-w-[80px] flex-1 bg-transparent py-1 text-[13px] text-zinc-800 dark:text-zinc-100 placeholder:text-zinc-400 focus-visible:outline-none"
			/>
		</div>
	);
}
