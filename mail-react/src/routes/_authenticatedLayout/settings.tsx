import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { accountSetName } from "@/entities/accounts";
import { resetPassword, userDelete } from "@/entities/my";
import { SettingsPage as SettingsPageLayout } from "@/features/settings/components/settings-page";
import { SettingsSection } from "@/features/settings/components/settings-section";
import { useSessionStore } from "@/shared/hooks/use-session";
import { useSettingStore } from "@/shared/hooks/use-setting";
import { useUiStore } from "@/shared/hooks/use-ui";
import { useUserStore } from "@/shared/hooks/use-user";
import { useT } from "@/shared/lib/i18n";
import { AuthPermissionCheck } from "@/shared/lib/perm";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Switch } from "@/shared/ui/switch";

export const Route = createFileRoute("/_authenticatedLayout/settings")({
	component: SettingsPage,
});

function SettingsPage() {
	const t = useT();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const lang = useSettingStore((s) => s.lang);
	const setLang = useSettingStore((s) => s.setLang);
	const website = useSettingStore((s) => s.settings);
	const dark = useUiStore((s) => s.dark);
	const setDark = useUiStore((s) => s.setDark);
	const clearLocalSession = useSessionStore((s) => s.clearLocalSession);
	const user = useUserStore((s) => s.user);
	const setUser = useUserStore((s) => s.setUser);
	const clearUser = useUserStore((s) => s.clearUser);

	const [editingName, setEditingName] = useState(false);
	const [nameInput, setNameInput] = useState(user?.name ?? "");
	const [savingName, setSavingName] = useState(false);

	const [password, setPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [savingPwd, setSavingPwd] = useState(false);

	const handleSaveName = async (e: React.FormEvent) => {
		e.preventDefault();
		const trimmed = nameInput.trim();
		if (!trimmed) {
			toast.error("Display name cannot be empty");
			return;
		}
		if (!user?.account?.accountId) return;
		if (trimmed === user.name) {
			setEditingName(false);
			return;
		}
		setSavingName(true);
		try {
			await accountSetName(user.account.accountId, trimmed);
			setUser({ ...user, name: trimmed });
			setEditingName(false);
			queryClient.invalidateQueries({ queryKey: ["accounts"] });
			toast.success("Display name updated");
		} finally {
			setSavingName(false);
		}
	};

	const handleResetPwd = async (e: React.FormEvent) => {
		e.preventDefault();
		if (password.length < 6) {
			toast.error("Password must be at least 6 characters");
			return;
		}
		if (password !== confirmPassword) {
			toast.error("Passwords do not match");
			return;
		}
		setSavingPwd(true);
		try {
			await resetPassword(password);
			setPassword("");
			setConfirmPassword("");
			toast.success("Password updated");
		} finally {
			setSavingPwd(false);
		}
	};

	const handleShowNotice = () => {
		if (!website.noticeTitle && !website.noticeContent) {
			toast.info("No system notice configured");
			return;
		}
		toast.info(website.noticeTitle || "Notice", {
			description: website.noticeContent,
		});
	};

	const handleDeleteSelf = async () => {
		if (!window.confirm("Delete your account permanently?")) return;
		await userDelete();
		clearLocalSession();
		clearUser();
		navigate({ to: "/login" });
	};

	return (
		<SettingsPageLayout
			title={t("settings")}
			subtitle="Manage your profile, preferences, and security."
		>
			<SettingsSection
				title="Profile"
				description="Your account identity and password settings."
				defaultExpanded
			>
				<div className="space-y-4">
					<div className="flex items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-3">
						<span className="text-sm text-zinc-600 dark:text-zinc-400">
							Username
						</span>
						{editingName ? (
							<form
								onSubmit={handleSaveName}
								className="flex items-center gap-2"
							>
								<Input
									value={nameInput}
									onChange={(e) => setNameInput(e.target.value)}
									className="h-8 w-44"
								/>
								<Button type="submit" size="sm" disabled={savingName}>
									{t("save")}
								</Button>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									onClick={() => setEditingName(false)}
								>
									{t("cancel")}
								</Button>
							</form>
						) : (
							<div className="flex items-center gap-3">
								<span className="text-sm font-medium">{user?.name || "-"}</span>
								<Button
									variant="outline"
									size="sm"
									onClick={() => {
										setNameInput(user?.name ?? "");
										setEditingName(true);
									}}
								>
									Edit
								</Button>
							</div>
						)}
					</div>

					<div className="flex items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-3">
						<span className="text-sm text-zinc-600 dark:text-zinc-400">
							Email Account
						</span>
						<span className="text-sm font-medium">{user?.email || "-"}</span>
					</div>

					<form onSubmit={handleResetPwd} className="space-y-3 pt-1">
						<label
							htmlFor="settings-new-password"
							className="block text-sm font-medium"
						>
							Change Password
						</label>
						<div className="grid gap-2 sm:grid-cols-2">
							<Input
								id="settings-new-password"
								type="password"
								value={password}
								onChange={(e) => setPassword(e.target.value)}
								placeholder="New password (min 6 chars)"
							/>
							<Input
								type="password"
								value={confirmPassword}
								onChange={(e) => setConfirmPassword(e.target.value)}
								placeholder="Confirm password"
							/>
						</div>
						<Button type="submit" size="sm" disabled={savingPwd}>
							{t("save")}
						</Button>
					</form>
				</div>
			</SettingsSection>

			<SettingsSection
				title="Preferences"
				description="Display language, theme, and notices."
			>
				<div className="space-y-4">
					<div className="flex items-center justify-between">
						<span className="text-sm">Language</span>
						<select
							value={lang}
							onChange={(e) => setLang(e.target.value as "en")}
							className="h-9 rounded-md border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 text-sm"
						>
							<option value="en">English</option>
						</select>
					</div>

					<div className="flex items-center justify-between">
						<span className="text-sm">Dark Mode</span>
						<Switch
							checked={dark}
							onCheckedChange={setDark}
							aria-label="Dark Mode"
						/>
					</div>

					{website.notice === 0 && (
						<div className="flex items-center justify-between border-t border-zinc-100 dark:border-zinc-800 pt-3">
							<span className="text-sm">System Notice</span>
							<Button variant="outline" size="sm" onClick={handleShowNotice}>
								View Notice
							</Button>
						</div>
					)}
				</div>
			</SettingsSection>

			<AuthPermissionCheck module="my" rule="delete">
				<SettingsSection
					title="Danger Zone"
					description="Permanently delete your account and all associated mailboxes."
				>
					<Button variant="destructive" size="sm" onClick={handleDeleteSelf}>
						Delete Account
					</Button>
				</SettingsSection>
			</AuthPermissionCheck>
		</SettingsPageLayout>
	);
}
