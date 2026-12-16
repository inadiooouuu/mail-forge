import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { emailSend } from "@/entities/emails";
import { useAccountStore } from "@/shared/hooks/use-account";
import { useUiStore } from "@/shared/hooks/use-ui";
import { useUserStore } from "@/shared/hooks/use-user";
import { getDraftDb } from "@/shared/lib/db";
import { useT } from "@/shared/lib/i18n";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

export function EmailComposerModal() {
	const t = useT();
	const queryClient = useQueryClient();
	const open = useUiStore((s) => s.composerOpen);
	const initialData = useUiStore((s) => s.composerData);
	const closeComposer = useUiStore((s) => s.closeComposer);
	const currentAccount = useAccountStore((s) => s.currentAccount);
	const user = useUserStore((s) => s.user);

	const [to, setTo] = useState("");
	const [subject, setSubject] = useState("");
	const [content, setContent] = useState("");
	const [sending, setSending] = useState(false);

	useEffect(() => {
		if (!open) return;
		setTo(initialData?.to ?? "");
		setSubject(initialData?.subject ?? "");
		setContent(initialData?.content ?? "");
	}, [open, initialData]);

	if (!open) return null;

	const handleSaveDraft = async () => {
		const db = getDraftDb(user?.email);
		if (!db) return;
		const payload = {
			accountId: currentAccount?.accountId,
			to,
			subject,
			content,
			text: content.replace(/<[^>]+>/g, ""),
			createTime: Date.now(),
		};
		if (initialData?.draftId) {
			await db.draft.update(initialData.draftId, payload);
		} else {
			await db.draft.add(payload);
		}
		toast.success("Draft saved");
		closeComposer();
	};

	const handleSend = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!currentAccount?.accountId) {
			toast.error("This user has no active sender account");
			return;
		}
		if (!to.trim()) {
			toast.error("Recipient required");
			return;
		}
		setSending(true);
		try {
			// ponytail: plain textarea body for MVP; swap to @tiptap/react rich-text + attachments when needed.
			await emailSend({
				accountId: currentAccount.accountId,
				receiveEmail: to
					.split(",")
					.map((s) => s.trim())
					.filter(Boolean),
				subject,
				html: content.replace(/\n/g, "<br/>"),
				text: content,
				attachments: [],
			});
			if (initialData?.draftId) {
				await getDraftDb(user?.email)?.draft.delete(initialData.draftId);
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

	// Gmail-style docked compose window: no backdrop, no outside-click/Esc dismiss.
	// ponytail: no minimize/expand; add when users ask for it.
	return (
		<div className="fixed bottom-0 right-0 z-50 w-full sm:right-6 sm:w-[560px]">
			<form
				onSubmit={handleSend}
				className="flex max-h-[85svh] flex-col overflow-hidden rounded-t-xl border border-b-0 border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-2xl"
			>
				<div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 px-4 py-3">
					<span className="font-semibold text-sm">{t("compose")}</span>
					<button
						type="button"
						onClick={closeComposer}
						className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
					>
						<X className="h-4 w-4" />
					</button>
				</div>

				<div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
					<div className="text-xs text-zinc-500">
						From: {currentAccount?.email || user?.email}
					</div>
					<Input
						value={to}
						onChange={(e) => setTo(e.target.value)}
						placeholder={`${t("recipient")} (comma separated)`}
					/>
					<Input
						value={subject}
						onChange={(e) => setSubject(e.target.value)}
						placeholder={t("subject")}
					/>
					<textarea
						value={content}
						onChange={(e) => setContent(e.target.value)}
						rows={10}
						placeholder="Write your message..."
						className="w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-transparent p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
					/>
				</div>

				<div className="flex items-center justify-end gap-2 border-t border-zinc-200 dark:border-zinc-800 px-4 py-3">
					<Button type="button" variant="outline" onClick={handleSaveDraft}>
						Save Draft
					</Button>
					<Button type="submit" disabled={sending}>
						{t("send")}
					</Button>
				</div>
			</form>
		</div>
	);
}
