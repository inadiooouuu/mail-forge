import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import TextAlign from "@tiptap/extension-text-align";
import type { Editor } from "@tiptap/react";
import { EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { cn } from "@/shared/lib/utils";

export function composerExtensions(placeholder: string) {
	return [
		StarterKit,
		TextAlign.configure({ types: ["heading", "paragraph"] }),
		Placeholder.configure({ placeholder }),
		Image,
	];
}

interface ComposeEditorProps {
	editor: Editor | null;
	className?: string;
}

export function ComposeEditor({ editor, className }: ComposeEditorProps) {
	if (!editor) return null;
	return (
		<EditorContent
			editor={editor}
			className={cn(
				"compose-editor min-h-[160px] max-h-[320px] overflow-y-auto px-4 py-3 text-sm text-zinc-800 dark:text-zinc-100 [&_.tiptap]:min-h-[140px] [&_.tiptap]:outline-none [&_.tiptap_p]:my-1 [&_.tiptap_h2]:my-2 [&_.tiptap_h2]:text-lg [&_.tiptap_h2]:font-semibold [&_.tiptap_ul]:list-disc [&_.tiptap_ul]:pl-5 [&_.tiptap_ol]:list-decimal [&_.tiptap_ol]:pl-5 [&_.tiptap_a]:text-blue-600 [&_.tiptap_a]:underline [&_.tiptap_hr]:my-3 [&_.tiptap_hr]:border-zinc-200 dark:[&_.tiptap_hr]:border-zinc-700 [&_.tiptap_img]:max-w-full [&_.tiptap_p.is-editor-empty:first-child::before]:float-left [&_.tiptap_p.is-editor-empty:first-child::before]:h-0 [&_.tiptap_p.is-editor-empty:first-child::before]:text-zinc-400 [&_.tiptap_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)] [&_.tiptap_p.is-editor-empty:first-child::before]:pointer-events-none",
				className,
			)}
		/>
	);
}
