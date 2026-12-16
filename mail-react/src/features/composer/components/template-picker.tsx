import { useEffect, useRef } from "react";
import { EMAIL_TEMPLATES, type EmailTemplate } from "../email-templates";

interface TemplatePickerProps {
	onPick: (template: EmailTemplate) => void;
	onClose: () => void;
}

export function TemplatePicker({ onPick, onClose }: TemplatePickerProps) {
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const onDown = (e: MouseEvent) => {
			const target = e.target as Element;
			// The trigger button toggles the picker itself; don't close-then-reopen.
			if (target.closest?.("[data-picker-trigger]")) return;
			if (ref.current && !ref.current.contains(target)) onClose();
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") onClose();
		};
		document.addEventListener("mousedown", onDown);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("mousedown", onDown);
			document.removeEventListener("keydown", onKey);
		};
	}, [onClose]);

	return (
		<div
			ref={ref}
			role="menu"
			className="absolute bottom-full right-0 z-10 mb-2 w-[200px] overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 py-1 shadow-2xl"
		>
			{EMAIL_TEMPLATES.map((template) => (
				<button
					key={template.id}
					type="button"
					role="menuitem"
					onClick={() => {
						onPick(template);
						onClose();
					}}
					className="block w-full cursor-pointer px-3 py-2 text-left text-sm text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
				>
					{template.name}
				</button>
			))}
		</div>
	);
}
