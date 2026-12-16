import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import {
	AlignCenter,
	AlignJustify,
	AlignLeft,
	AlignRight,
	Bold,
	FileText,
	Image as ImageIcon,
	Italic,
	Link as LinkIcon,
	List,
	ListOrdered,
	Minus,
	Smile,
	Underline,
} from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "@/shared/lib/i18n";
import { cn } from "@/shared/lib/utils";

interface ComposeToolbarProps {
	editor: Editor;
	emojiOpen: boolean;
	templatesOpen: boolean;
	onToggleEmoji: () => void;
	onToggleTemplates: () => void;
}

function ToolButton({
	label,
	active,
	onClick,
	children,
	highlighted,
	pickerTrigger,
}: {
	label: string;
	active?: boolean;
	highlighted?: boolean;
	onClick: () => void;
	children: ReactNode;
	pickerTrigger?: boolean;
}) {
	return (
		<button
			type="button"
			aria-label={label}
			title={label}
			data-picker-trigger={pickerTrigger ? "" : undefined}
			onMouseDown={(e) => e.preventDefault()}
			onClick={onClick}
			className={cn(
				"flex h-7 min-w-7 cursor-pointer items-center justify-center rounded-md border border-transparent px-1 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-700",
				(active || highlighted) &&
					"border-sky-400 bg-sky-100 text-zinc-900 dark:border-sky-500 dark:bg-sky-900/40 dark:text-zinc-100",
			)}
		>
			{children}
		</button>
	);
}

export function ComposeToolbar({
	editor,
	emojiOpen,
	templatesOpen,
	onToggleEmoji,
	onToggleTemplates,
}: ComposeToolbarProps) {
	const t = useT();
	const state = useEditorState({
		editor,
		selector: ({ editor: e }) => ({
			bold: e.isActive("bold"),
			italic: e.isActive("italic"),
			underline: e.isActive("underline"),
			link: e.isActive("link"),
			bulletList: e.isActive("bulletList"),
			orderedList: e.isActive("orderedList"),
			alignLeft: e.isActive({ textAlign: "left" }),
			alignCenter: e.isActive({ textAlign: "center" }),
			alignRight: e.isActive({ textAlign: "right" }),
			alignJustify: e.isActive({ textAlign: "justify" }),
		}),
	});

	const handleLink = () => {
		const previous = editor.getAttributes("link").href as string | undefined;
		const url = window.prompt("URL", previous ?? "");
		if (url === null) return;
		const href = url.trim();
		if (!href) {
			editor.chain().focus().extendMarkRange("link").unsetLink().run();
			return;
		}
		editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
	};

	const handleImage = () => {
		const src = window.prompt("Image URL");
		if (!src?.trim()) return;
		editor.chain().focus().setImage({ src: src.trim() }).run();
	};

	const divider = (
		<span className="mx-1 h-4 w-px bg-zinc-300 dark:bg-zinc-600" />
	);

	return (
		<div className="flex flex-wrap items-center gap-0.5 border-y border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-2 py-1">
			<ToolButton
				label={t("bold")}
				active={state.bold}
				onClick={() => editor.chain().focus().toggleBold().run()}
			>
				<Bold className="h-[15px] w-[15px]" />
			</ToolButton>
			<ToolButton
				label={t("italic")}
				active={state.italic}
				onClick={() => editor.chain().focus().toggleItalic().run()}
			>
				<Italic className="h-[15px] w-[15px]" />
			</ToolButton>
			<ToolButton
				label={t("underline")}
				active={state.underline}
				onClick={() => editor.chain().focus().toggleUnderline().run()}
			>
				<Underline className="h-[15px] w-[15px]" />
			</ToolButton>
			<ToolButton label={t("link")} active={state.link} onClick={handleLink}>
				<LinkIcon className="h-[15px] w-[15px]" />
			</ToolButton>
			<ToolButton
				label={t("emoji")}
				pickerTrigger
				highlighted={emojiOpen}
				onClick={onToggleEmoji}
			>
				<Smile className="h-[15px] w-[15px]" />
			</ToolButton>
			<ToolButton label={t("image")} onClick={handleImage}>
				<ImageIcon className="h-[15px] w-[15px]" />
			</ToolButton>
			<ToolButton
				label={t("bulletList")}
				active={state.bulletList}
				onClick={() => editor.chain().focus().toggleBulletList().run()}
			>
				<List className="h-[15px] w-[15px]" />
			</ToolButton>
			<ToolButton
				label={t("orderedList")}
				active={state.orderedList}
				onClick={() => editor.chain().focus().toggleOrderedList().run()}
			>
				<ListOrdered className="h-[15px] w-[15px]" />
			</ToolButton>
			<ToolButton
				label={t("divider")}
				onClick={() => editor.chain().focus().setHorizontalRule().run()}
			>
				<Minus className="h-[15px] w-[15px]" />
			</ToolButton>
			{divider}
			<ToolButton
				label={t("alignLeft")}
				active={state.alignLeft}
				onClick={() => editor.chain().focus().setTextAlign("left").run()}
			>
				<AlignLeft className="h-[15px] w-[15px]" />
			</ToolButton>
			<ToolButton
				label={t("alignCenter")}
				active={state.alignCenter}
				onClick={() => editor.chain().focus().setTextAlign("center").run()}
			>
				<AlignCenter className="h-[15px] w-[15px]" />
			</ToolButton>
			<ToolButton
				label={t("alignRight")}
				active={state.alignRight}
				onClick={() => editor.chain().focus().setTextAlign("right").run()}
			>
				<AlignRight className="h-[15px] w-[15px]" />
			</ToolButton>
			<ToolButton
				label={t("alignJustify")}
				active={state.alignJustify}
				onClick={() => editor.chain().focus().setTextAlign("justify").run()}
			>
				<AlignJustify className="h-[15px] w-[15px]" />
			</ToolButton>
			{divider}
			<ToolButton
				label={t("templates")}
				pickerTrigger
				highlighted={templatesOpen}
				onClick={onToggleTemplates}
			>
				<FileText className="h-[15px] w-[15px]" />
				<span className="ml-1 text-xs">{t("templates")}</span>
			</ToolButton>
		</div>
	);
}
