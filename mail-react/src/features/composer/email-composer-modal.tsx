import { useQueryClient } from "@tanstack/react-query";
import { useEditor } from "@tiptap/react";
import { Send, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { emailSend } from "@/entities/emails";
import { useAccountStore } from "@/shared/hooks/use-account";
import { useUiStore } from "@/shared/hooks/use-ui";
import { useUserStore } from "@/shared/hooks/use-user";
import { getDraftDb } from "@/shared/lib/db";
import { useT } from "@/shared/lib/i18n";
import { Button } from "@/shared/ui/button";
import {
	AttachmentPicker,
	AttachmentStrip,
	type ComposerAttachment,
} from "./components/attachment-picker";
import { ComposeEditor, composerExtensions } from "./components/compose-editor";
import { ComposeToolbar } from "./components/compose-toolbar";
import { ComposerRecipients } from "./components/composer-recipients";
import { EmojiPicker } from "./components/emoji-picker";
import { TemplatePicker } from "./components/template-picker";
import type { EmailTemplate } from "./email-templates";

/** Plain text (no tags) is wrapped into paragraphs so line breaks survive. */
function toEditorContent(content: string): string {
	if (!content) return "";
	if (/<[a-z][\s\S]*>/i.test(content)) return content;
	return content
		.split(/\n/)
		.map(
			(line) =>
				`<p>${line.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] ?? c)}</p>`,
		)
		.join("");
}

export function EmailComposerModal() {
	const t = useT();
	const queryClient = useQueryClient();
	const open = useUiStore((s) => s.composerOpen);
	const initialData = useUiStore((s) => s.composerData);
	const closeComposer = useUiStore((s) => s.closeComposer);
	const currentAccount = useAccountStore((s) => s.currentAccount);
	const user = useUserStore((s) => s.user);

	const [to, setTo] = useState<string[]>([]);
	const [cc, setCc] = useState<string[]>([]);
	const [bcc, setBcc] = useState<string[]>([]);
	const [showCc, setShowCc] = useState(false);
	const [showBcc, setShowBcc] = useState(false);
	const [subject, setSubject] = useState("");
	const [attachments, setAttachments] = useState<ComposerAttachment[]>([]);
	const [sending, setSending] = useState(false);
	const [emojiOpen, setEmojiOpen] = useState(false);
	const [templatesOpen, setTemplatesOpen] = useState(false);

	const editor = useEditor({
		extensions: composerExtensions(t("typeSomething")),
		content: "",
		editorProps: {
			attributes: {
				class: "outline-none",
			},
		},
	});

	const closeEmoji = useCallback(() => setEmojiOpen(false), []);
	const closeTemplates = useCallback(() => setTemplatesOpen(false), []);

	// Reset fields whenever the composer opens with new initial data.
	useEffect(() => {
		if (!open) return;
		setTo(
			(initialData?.to ?? "")
				.split(",")
				.map((s) => s.trim())
				.filter(Boolean),
		);
		setCc([]);
		setBcc([]);
		setShowCc(false);
		setShowBcc(false);
		setSubject(initialData?.subject ?? "");
		setAttachments([]);
		setEmojiOpen(false);
		setTemplatesOpen(false);
		editor?.commands.setContent(toEditorContent(initialData?.content ?? ""));

		if (initialData?.draftId) {
			const draftId = initialData.draftId;
			getDraftDb(user?.email)
				?.att.get(draftId)
				.then((row) => {
					if (!row) return;
					setAttachments(
						row.files.map((f) => ({
							filename: f.filename,
							type: f.mimeType,
							size: f.size,
							content: f.content,
						})),
					);
				})
				.catch(() => undefined);
		}
	}, [open, initialData, editor, user?.email]);

	if (!open) return null;

	const handleSaveDraft = async () => {
		const db = getDraftDb(user?.email);
		if (!db || !editor) return;
		const payload = {
			accountId: currentAccount?.accountId,
			to: to.join(", "),
			subject,
			content: editor.getHTML(),
			text: editor.getText(),
			createTime: Date.now(),
		};
		let draftId = initialData?.draftId;
		if (draftId) {
			await db.draft.update(draftId, payload);
		} else {
			draftId = await db.draft.add(payload);
		}
		await db.att.put({
			draftId,
			files: attachments.map((a) => ({
				filename: a.filename,
				mimeType: a.type,
				size: a.size,
				content: a.content,
			})),
		});
		toast.success("Draft saved");
		closeComposer();
	};

	const handleSend = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!editor) return;
		if (!currentAccount?.accountId) {
			toast.error("This user has no active sender account");
			return;
		}
		if (to.length === 0) {
			toast.error("Recipient required");
			return;
		}
		setSending(true);
		try {
			await emailSend({
				accountId: currentAccount.accountId,
				receiveEmail: to,
				ccEmail: cc,
				bccEmail: bcc,
				subject,
				html: editor.getHTML(),
				text: editor.getText(),
				attachments: attachments.map((a) => ({
					content: a.content,
					filename: a.filename,
					type: a.type,
					size: a.size,
				})),
			});
			if (initialData?.draftId) {
				const db = getDraftDb(user?.email);
				await db?.draft.delete(initialData.draftId);
				await db?.att.delete(initialData.draftId);
			}
			toast.success("Email sent");
			queryClient.invalidateQueries({ queryKey: ["emails"] });
			closeComposer();
		} catch (err) {
			const message = (err as { message?: string } | null)?.message;
			toast.error(message || "Send failed");
		} finally {
			setSending(false);
		}
	};

	const handleTemplatePick = (template: EmailTemplate) => {
		editor?.commands.setContent(template.html);
		editor?.commands.focus();
	};

	// Gmail-style docked compose window: no backdrop, no outside-click/Esc dismiss.
	return (
		<div className="fixed bottom-0 right-0 z-50 w-full sm:right-6 sm:w-[520px]">
			<form
				onSubmit={handleSend}
				className="flex max-h-[85svh] flex-col overflow-hidden rounded-t-xl border border-b-0 border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-2xl"
			>
				<div className="flex items-start gap-2 border-b border-zinc-100 dark:border-zinc-800 px-4 py-2">
					<div className="flex min-w-0 flex-1 flex-col gap-1">
						<div className="flex items-center gap-2">
							<ComposerRecipients label="To:" values={to} onChange={setTo} />
							<button
								type="button"
								onClick={() => setShowCc((v) => !v)}
								className="cursor-pointer text-[13px] text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
							>
								{t("cc")}
							</button>
							<button
								type="button"
								onClick={() => setShowBcc((v) => !v)}
								className="cursor-pointer text-[13px] text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
							>
								{t("bcc")}
							</button>
						</div>
						{showCc && (
							<ComposerRecipients
								label={`${t("cc")}:`}
								values={cc}
								onChange={setCc}
							/>
						)}
						{showBcc && (
							<ComposerRecipients
								label={`${t("bcc")}:`}
								values={bcc}
								onChange={setBcc}
							/>
						)}
					</div>
					<button
						type="button"
						aria-label="Close"
						onClick={closeComposer}
						className="mt-1 cursor-pointer text-zinc-400 hover:text-zinc-600"
					>
						<X className="h-4 w-4" />
					</button>
				</div>

				<input
					value={subject}
					onChange={(e) => setSubject(e.target.value)}
					placeholder={t("subject")}
					className="border-b border-zinc-100 dark:border-zinc-800 bg-transparent px-4 py-2 text-sm text-zinc-800 dark:text-zinc-100 placeholder:text-zinc-400 focus-visible:outline-none"
				/>

				{editor && (
					<div className="relative">
						<ComposeToolbar
							editor={editor}
							emojiOpen={emojiOpen}
							templatesOpen={templatesOpen}
							onToggleEmoji={() => {
								setTemplatesOpen(false);
								setEmojiOpen((v) => !v);
							}}
							onToggleTemplates={() => {
								setEmojiOpen(false);
								setTemplatesOpen((v) => !v);
							}}
						/>
						{emojiOpen && (
							<EmojiPicker
								onPick={(char) =>
									editor.chain().focus().insertContent(char).run()
								}
								onClose={closeEmoji}
							/>
						)}
						{templatesOpen && (
							<TemplatePicker
								onPick={handleTemplatePick}
								onClose={closeTemplates}
							/>
						)}
					</div>
				)}

				<div className="min-h-0 flex-1 overflow-y-auto">
					<ComposeEditor editor={editor} />
				</div>

				<AttachmentStrip
					attachments={attachments}
					onRemove={(index) =>
						setAttachments((prev) => prev.filter((_, i) => i !== index))
					}
				/>

				<div className="flex items-center gap-2 border-t border-zinc-200 dark:border-zinc-800 px-4 py-3">
					<AttachmentPicker
						attachmentCount={attachments.length}
						onAdd={(file) => setAttachments((prev) => [...prev, file])}
					/>
					<div className="ml-auto flex items-center gap-2">
						<Button type="button" variant="outline" onClick={handleSaveDraft}>
							{t("saveDraft")}
						</Button>
						<Button
							type="submit"
							disabled={sending}
							className="rounded-lg bg-[#21963A] text-white hover:bg-[#1b8233]"
						>
							<Send className="h-4 w-4" />
							{t("send")}
						</Button>
					</div>
				</div>
			</form>
		</div>
	);
}
