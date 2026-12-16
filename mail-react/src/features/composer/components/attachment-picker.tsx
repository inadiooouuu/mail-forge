import { Paperclip, X } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import { useT } from "@/shared/lib/i18n";
import { formatBytes } from "@/shared/lib/utils";

export const MAX_ATTACHMENTS = 10;

export interface ComposerAttachment {
	filename: string;
	type: string;
	size: number;
	content: string;
}

function readAsBase64(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			const result = typeof reader.result === "string" ? reader.result : "";
			resolve(result.split(",")[1] ?? "");
		};
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(file);
	});
}

interface AttachmentStripProps {
	attachments: ComposerAttachment[];
	onRemove: (index: number) => void;
}

export function AttachmentStrip({
	attachments,
	onRemove,
}: AttachmentStripProps) {
	const t = useT();
	if (attachments.length === 0) return null;
	return (
		<ul className="flex flex-col gap-1 px-4 pb-2">
			{attachments.map((file, index) => (
				<li
					// biome-ignore lint/suspicious/noArrayIndexKey: attachments have no stable id; list is small and only appended/removed by index
					key={`${file.filename}-${index}`}
					className="flex items-center justify-between gap-2 rounded-md bg-zinc-50 dark:bg-zinc-800 px-2 py-1 text-xs text-zinc-700 dark:text-zinc-200"
				>
					<span className="min-w-0 truncate">{file.filename}</span>
					<span className="shrink-0 text-zinc-400">
						{formatBytes(file.size)}
					</span>
					<button
						type="button"
						aria-label={t("removeAttachment")}
						title={t("removeAttachment")}
						onClick={() => onRemove(index)}
						className="shrink-0 cursor-pointer text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
					>
						<X className="h-3.5 w-3.5" />
					</button>
				</li>
			))}
		</ul>
	);
}

interface AttachmentPickerProps {
	onAdd: (attachment: ComposerAttachment) => void;
	attachmentCount: number;
}

export function AttachmentPicker({
	onAdd,
	attachmentCount,
}: AttachmentPickerProps) {
	const t = useT();
	const inputRef = useRef<HTMLInputElement>(null);

	const handleFiles = async (files: FileList | null) => {
		if (!files) return;
		const room = MAX_ATTACHMENTS - attachmentCount;
		const picked = Array.from(files);
		const accepted = picked.slice(0, Math.max(room, 0));
		if (picked.length > accepted.length) {
			toast.error(`You can attach at most ${MAX_ATTACHMENTS} files`);
		}
		for (const file of accepted) {
			const content = await readAsBase64(file);
			onAdd({
				filename: file.name,
				type: file.type || "application/octet-stream",
				size: file.size,
				content,
			});
		}
		if (inputRef.current) inputRef.current.value = "";
	};

	return (
		<>
			<input
				ref={inputRef}
				type="file"
				multiple
				hidden
				onChange={(e) => handleFiles(e.target.files)}
			/>
			<button
				type="button"
				aria-label={t("attachFile")}
				title={t("attachFile")}
				onClick={() => inputRef.current?.click()}
				className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
			>
				<Paperclip className="h-4 w-4" />
			</button>
		</>
	);
}
