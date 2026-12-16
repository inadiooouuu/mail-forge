import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Settings2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	deleteBackground,
	settingQuery,
	settingSet,
} from "@/entities/settings";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { SettingsSection } from "@/features/settings/components/settings-section";
import {
	type SettingModalKey,
	SettingModals,
} from "@/features/system-settings/setting-modals";
import { canOpenPath } from "@/shared/lib/authorization";
import { useT } from "@/shared/lib/i18n";
import { useHasPerm } from "@/shared/lib/perm";
import type { SystemSetting } from "@/shared/types/models";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Switch } from "@/shared/ui/switch";

export const Route = createFileRoute("/_authenticatedLayout/system-settings")({
	beforeLoad: ({ location }) => {
		if (!canOpenPath(location.pathname)) {
			throw redirect({ to: "/inbox" });
		}
	},
	component: SystemSettingsPage,
});

function SystemSettingsPage() {
	const t = useT();
	const queryClient = useQueryClient();
	const canEdit = useHasPerm("setting:set");
	const [modal, setModal] = useState<SettingModalKey>(null);

	const { data: setting, isLoading } = useQuery({
		queryKey: ["system-settings"],
		queryFn: settingQuery,
	});

	const refresh = () => {
		queryClient.invalidateQueries({ queryKey: ["system-settings"] });
		queryClient.invalidateQueries({ queryKey: ["website-config"] });
	};

	const patchSetting = async (patch: Partial<SystemSetting>) => {
		if (!canEdit) return;
		await settingSet(patch);
		toast.success("Saved");
		refresh();
	};

	const handleDeleteBg = async () => {
		if (!canEdit) return;
		await deleteBackground();
		toast.success("Background removed");
		refresh();
	};

	const previewNotice = () => {
		if (!setting?.noticeTitle && !setting?.noticeContent) {
			toast.info("No notice content configured");
			return;
		}
		toast.info(setting.noticeTitle || "Notice", {
			description: setting.noticeContent,
		});
	};

	return (
		<SettingsPage
			title={t("systemSettings")}
			subtitle="Configure registration, email delivery, storage, verification, and integrations."
		>
			{isLoading || !setting ? (
				<div className="py-10 text-center text-sm text-zinc-400">
					Loading settings...
				</div>
			) : (
				<>
					{/* 1. Website Settings */}
					<SettingsSection
						title="Website Settings"
						description="Registration, invite codes, and mailbox rules."
						defaultExpanded
					>
						<div className="space-y-3">
							<SettingRow label="User Registration">
								<Switch
									disabled={!canEdit}
									checked={setting.register === 0}
									onCheckedChange={(v) => patchSetting({ register: v ? 0 : 1 })}
								/>
							</SettingRow>
							<SettingRow label="Hide Login Domains">
								<Switch
									disabled={!canEdit}
									checked={setting.loginDomain === 1}
									onCheckedChange={(v) =>
										patchSetting({ loginDomain: v ? 1 : 0 })
									}
								/>
							</SettingRow>
							<SettingRow label="Invite Code">
								<select
									disabled={!canEdit}
									value={setting.regKey ?? 1}
									onChange={(e) =>
										patchSetting({ regKey: Number(e.target.value) })
									}
									className="h-8 rounded-md border border-zinc-200 dark:border-zinc-700 bg-transparent px-2 text-xs"
								>
									<option value={0}>Enable</option>
									<option value={1}>Disable</option>
									<option value={2}>Optional</option>
								</select>
							</SettingRow>
							<SettingRow label="Add Account">
								<Switch
									disabled={!canEdit}
									checked={setting.addEmail === 0}
									onCheckedChange={(v) => patchSetting({ addEmail: v ? 0 : 1 })}
								/>
							</SettingRow>
							<SettingRow label="Multiple Mailboxes">
								<Switch
									disabled={!canEdit}
									checked={setting.manyEmail === 0}
									onCheckedChange={(v) =>
										patchSetting({ manyEmail: v ? 0 : 1 })
									}
								/>
							</SettingRow>
							<SettingRow label="Sync Delete">
								<Switch
									disabled={!canEdit}
									checked={setting.syncDelete === 0}
									onCheckedChange={(v) =>
										patchSetting({ syncDelete: v ? 0 : 1 })
									}
								/>
							</SettingRow>
							<SettingRow label="Email Prefix Rules">
								<ConfigButton
									disabled={!canEdit}
									onClick={() => setModal("emailPrefix")}
								/>
							</SettingRow>
						</div>
					</SettingsSection>

					{/* 2. Customization */}
					<SettingsSection
						title="Customization"
						description="Site title, login appearance, and branding."
					>
						<div className="space-y-3">
							<SettingRow label="Website Title">
								<div className="flex items-center gap-2">
									<span className="max-w-32 truncate text-xs text-zinc-500">
										{setting.title || "Cloud Mail"}
									</span>
									<ConfigButton
										disabled={!canEdit}
										onClick={() => setModal("title")}
									/>
								</div>
							</SettingRow>
							<SettingRow label="Login Box Opacity">
								<Input
									type="number"
									step="0.01"
									min={0}
									max={1}
									disabled={!canEdit}
									defaultValue={setting.loginOpacity ?? 0.88}
									onBlur={(e) => {
										const v = Math.min(
											1,
											Math.max(0, Number(e.target.value) || 0.88),
										);
										if (v !== setting.loginOpacity) {
											patchSetting({ loginOpacity: v });
										}
									}}
									className="h-8 w-20 text-xs"
								/>
							</SettingRow>
							<SettingRow label="Login Background">
								<div className="flex items-center gap-1.5">
									<Badge>{setting.background ? "Set" : "None"}</Badge>
									<ConfigButton
										disabled={!canEdit}
										onClick={() => setModal("background")}
									/>
									{setting.background && (
										<Button
											type="button"
											variant="ghost"
											size="icon"
											className="h-7 w-7 text-red-600"
											disabled={!canEdit}
											onClick={handleDeleteBg}
											aria-label="Delete background"
										>
											<Trash2 className="h-3.5 w-3.5" />
										</Button>
									)}
								</div>
							</SettingRow>
						</div>
					</SettingsSection>

					{/* 3. Email Settings */}
					<SettingsSection
						title="Email Settings"
						description="Receiving, sending, auto refresh, and cleanup."
						defaultExpanded
					>
						<div className="space-y-3">
							<SettingRow label="Receive Email">
								<Switch
									disabled={!canEdit}
									checked={setting.receive === 0}
									onCheckedChange={(v) => patchSetting({ receive: v ? 0 : 1 })}
								/>
							</SettingRow>
							<SettingRow label="Auto Refresh">
								<Switch
									disabled={!canEdit}
									checked={setting.autoRefresh === 2}
									onCheckedChange={(v) =>
										patchSetting({ autoRefresh: v ? 2 : 1 })
									}
								/>
							</SettingRow>
							<SettingRow label="Send Email">
								<Switch
									disabled={!canEdit}
									checked={setting.send === 0}
									onCheckedChange={(v) => patchSetting({ send: v ? 0 : 1 })}
								/>
							</SettingRow>
							<SettingRow label="Catch-all (No Recipient)">
								<Switch
									disabled={!canEdit}
									checked={setting.noRecipient === 0}
									onCheckedChange={(v) =>
										patchSetting({ noRecipient: v ? 0 : 1 })
									}
								/>
							</SettingRow>
							<SettingRow
								label={
									setting.hasCfEmail
										? "Cloudflare Email Sending"
										: "Resend Tokens"
								}
							>
								{setting.hasCfEmail ? (
									<Badge>Enabled</Badge>
								) : (
									<ConfigButton
										disabled={!canEdit}
										onClick={() => setModal("resend")}
									/>
								)}
							</SettingRow>
							<SettingRow label="Blacklist">
								<ConfigButton
									disabled={!canEdit}
									onClick={() => setModal("blacklist")}
								/>
							</SettingRow>
							<SettingRow label="Auto Clean">
								<div className="flex items-center gap-2">
									<span className="text-xs text-zinc-500">
										{setting.autoCleanDays > 0
											? `${setting.autoCleanDays}d`
											: "Off"}
									</span>
									<ConfigButton
										disabled={!canEdit}
										onClick={() => setModal("autoClean")}
									/>
								</div>
							</SettingRow>
						</div>
					</SettingsSection>

					{/* 4. Email Push */}
					<SettingsSection
						title="Email Push & Forwarding"
						description="Telegram, email forwarding, webhook, and rules."
					>
						<div className="space-y-3">
							<SettingRow label="Telegram Bot">
								<div className="flex items-center gap-2">
									<StatusBadge enabled={setting.tgBotStatus === 0} />
									<ConfigButton
										disabled={!canEdit}
										onClick={() => setModal("telegram")}
									/>
								</div>
							</SettingRow>
							<SettingRow label="Other Email">
								<div className="flex items-center gap-2">
									<StatusBadge enabled={setting.forwardStatus === 0} />
									<ConfigButton
										disabled={!canEdit}
										onClick={() => setModal("forwardEmail")}
									/>
								</div>
							</SettingRow>
							<SettingRow label="Webhook">
								<div className="flex items-center gap-2">
									<StatusBadge enabled={setting.webhookStatus === 0} />
									<ConfigButton
										disabled={!canEdit}
										onClick={() => setModal("webhook")}
									/>
								</div>
							</SettingRow>
							<SettingRow label="Forwarding Rules">
								<div className="flex items-center gap-2">
									<Badge>
										{setting.ruleType === 0 ? "Forward All" : "Rules"}
									</Badge>
									<ConfigButton
										disabled={!canEdit}
										onClick={() => setModal("forwardRules")}
									/>
								</div>
							</SettingRow>
						</div>
					</SettingsSection>

					{/* 5. Object Storage */}
					<SettingsSection
						title="Object Storage (OSS)"
						description="S3-compatible storage configuration."
					>
						<div className="space-y-3">
							<SettingRow label="S3 Configuration">
								<ConfigButton
									disabled={!canEdit}
									onClick={() => setModal("s3")}
								/>
							</SettingRow>
							<SettingRow label="Storage Type">
								<Badge>{setting.storageType || "Default"}</Badge>
							</SettingRow>
						</div>
					</SettingsSection>

					{/* 6. Turnstile Verification */}
					<SettingsSection
						title="Turnstile Verification"
						description="Human verification for signup, login, and add-email."
					>
						<div className="space-y-3">
							<SettingRow label="Sign Up Verification">
								<VerifySelect
									disabled={!canEdit}
									value={setting.registerVerify ?? 1}
									onChange={(v) => patchSetting({ registerVerify: v })}
								/>
							</SettingRow>
							<SettingRow label="Login Verification">
								<VerifySelect
									disabled={!canEdit}
									value={setting.loginVerify ?? 1}
									onChange={(v) => patchSetting({ loginVerify: v })}
								/>
							</SettingRow>
							<SettingRow label="Add Email Verification">
								<VerifySelect
									disabled={!canEdit}
									value={setting.addEmailVerify ?? 1}
									onChange={(v) => patchSetting({ addEmailVerify: v })}
								/>
							</SettingRow>
							<SettingRow label="Keys & Thresholds">
								<div className="flex items-center gap-2">
									<span className="text-xs text-zinc-500">
										{setting.siteKey
											? `${setting.siteKey.slice(0, 6)}***`
											: "Not set"}
									</span>
									<ConfigButton
										disabled={!canEdit}
										onClick={() => setModal("turnstile")}
									/>
								</div>
							</SettingRow>
						</div>
					</SettingsSection>

					{/* 7. Notice Popup */}
					<SettingsSection
						title="Notice Popup"
						description="Site-wide announcement popup."
					>
						<div className="space-y-3">
							<SettingRow label="Popup Status">
								<div className="flex items-center gap-2">
									<StatusBadge enabled={setting.notice === 0} />
									<ConfigButton
										disabled={!canEdit}
										onClick={() => setModal("notice")}
									/>
								</div>
							</SettingRow>
							<SettingRow label="Preview">
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="h-7 text-xs"
									onClick={previewNotice}
								>
									Preview
								</Button>
							</SettingRow>
						</div>
					</SettingsSection>

					{/* 8. Workers AI */}
					<SettingsSection
						title="Workers AI"
						description="AI code recognition and filters."
					>
						<div className="space-y-3">
							<SettingRow label="Code Recognition">
								<Switch
									disabled={!canEdit}
									checked={setting.aiCode === 0}
									onCheckedChange={(v) => patchSetting({ aiCode: v ? 0 : 1 })}
								/>
							</SettingRow>
							<SettingRow label="Recognition Rules">
								<ConfigButton
									disabled={!canEdit}
									onClick={() => setModal("aiCodeFilter")}
								/>
							</SettingRow>
						</div>
					</SettingsSection>

					{/* 9. OAuth Login */}
					<SettingsSection
						title="OAuth Login"
						description="Third-party sign-in providers."
					>
						<div className="space-y-3">
							<SettingRow label="Linux.do">
								<div className="flex items-center gap-2">
									<StatusBadge enabled={setting.linuxdoSwitch === 0} />
									<ConfigButton
										disabled={!canEdit}
										onClick={() => setModal("oauth-linuxdo")}
									/>
								</div>
							</SettingRow>
							<SettingRow label="GitHub">
								<div className="flex items-center gap-2">
									<StatusBadge enabled={setting.githubSwitch === 0} />
									<ConfigButton
										disabled={!canEdit}
										onClick={() => setModal("oauth-github")}
									/>
								</div>
							</SettingRow>
							<SettingRow label="Google">
								<div className="flex items-center gap-2">
									<StatusBadge enabled={setting.googleSwitch === 0} />
									<ConfigButton
										disabled={!canEdit}
										onClick={() => setModal("oauth-google")}
									/>
								</div>
							</SettingRow>
						</div>
					</SettingsSection>
					<SettingModals
						modal={modal}
						setting={setting}
						onClose={() => setModal(null)}
						onSaved={refresh}
					/>
				</>
			)}
		</SettingsPage>
	);
}

function SettingRow({
	label,
	children,
}: {
	label: string;
	children: React.ReactNode;
}) {
	return (
		<div className="flex items-center justify-between gap-3 text-sm">
			<span className="text-zinc-600 dark:text-zinc-400">{label}</span>
			{children}
		</div>
	);
}

function ConfigButton({
	onClick,
	disabled,
}: {
	onClick: () => void;
	disabled?: boolean;
}) {
	return (
		<Button
			type="button"
			variant="outline"
			size="icon"
			className="h-7 w-7"
			disabled={disabled}
			onClick={onClick}
			aria-label="Configure"
		>
			<Settings2 className="h-3.5 w-3.5" />
		</Button>
	);
}

function StatusBadge({ enabled }: { enabled: boolean }) {
	return (
		<Badge variant={enabled ? "default" : "neutral"}>
			{enabled ? "Enabled" : "Disabled"}
		</Badge>
	);
}

function VerifySelect({
	value,
	onChange,
	disabled,
}: {
	value: number;
	onChange: (value: number) => void;
	disabled?: boolean;
}) {
	return (
		<select
			disabled={disabled}
			value={value}
			onChange={(e) => onChange(Number(e.target.value))}
			className="h-8 rounded-md border border-zinc-200 dark:border-zinc-700 bg-transparent px-2 text-xs"
		>
			<option value={0}>Enable</option>
			<option value={1}>Disable</option>
			<option value={2}>Rules</option>
		</select>
	);
}
