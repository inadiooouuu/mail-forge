import { useEffect, useState } from "react";
import { toast } from "sonner";
import { setBackground, setBlackList, settingSet } from "@/entities/settings";
import type { SystemSetting } from "@/shared/types/models";
import { Button } from "@/shared/ui/button";
import { Dialog } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { Switch } from "@/shared/ui/switch";

export type SettingModalKey =
	| null
	| "title"
	| "emailPrefix"
	| "background"
	| "resend"
	| "blacklist"
	| "autoClean"
	| "telegram"
	| "forwardEmail"
	| "webhook"
	| "forwardRules"
	| "s3"
	| "turnstile"
	| "notice"
	| "aiCodeFilter"
	| "oauth-linuxdo"
	| "oauth-github"
	| "oauth-google";

interface SettingModalsProps {
	modal: SettingModalKey;
	setting: SystemSetting;
	onClose: () => void;
	onSaved: () => void;
}

const MODAL_TITLES: Record<Exclude<SettingModalKey, null>, string> = {
	title: "Website Title",
	emailPrefix: "Email Prefix Rules",
	background: "Login Background",
	resend: "Resend API Tokens",
	blacklist: "Email Blacklist",
	autoClean: "Auto Clean",
	telegram: "Telegram Bot",
	forwardEmail: "Forward to Email",
	webhook: "Webhook",
	forwardRules: "Forwarding Rules",
	s3: "S3 Object Storage",
	turnstile: "Turnstile Verification",
	notice: "Notice Popup",
	aiCodeFilter: "Workers AI Filter Rules",
	"oauth-linuxdo": "Linux.do OAuth",
	"oauth-github": "GitHub OAuth",
	"oauth-google": "Google OAuth",
};

export function SettingModals({
	modal,
	setting,
	onClose,
	onSaved,
}: SettingModalsProps) {
	const [saving, setSaving] = useState(false);

	// Title
	const [title, setTitle] = useState("");
	// Email prefix
	const [minEmailPrefix, setMinEmailPrefix] = useState(0);
	const [emailPrefixFilter, setEmailPrefixFilter] = useState("");
	// Background
	const [bgUrl, setBgUrl] = useState("");
	// Resend
	const [resendDomain, setResendDomain] = useState("");
	const [resendToken, setResendToken] = useState("");
	// Blacklist
	const [blackSubject, setBlackSubject] = useState("");
	const [blackContent, setBlackContent] = useState("");
	const [blackFrom, setBlackFrom] = useState("");
	// Auto clean
	const [autoCleanDays, setAutoCleanDays] = useState(0);
	const [autoCleanExclude, setAutoCleanExclude] = useState("");
	// Telegram
	const [tgBotStatus, setTgBotStatus] = useState(1);
	const [tgBotToken, setTgBotToken] = useState("");
	const [tgChatId, setTgChatId] = useState("");
	const [tgMsgFrom, setTgMsgFrom] = useState("only-name");
	const [tgMsgTo, setTgMsgTo] = useState("show");
	const [tgMsgText, setTgMsgText] = useState("hide");
	// Forward email
	const [forwardStatus, setForwardStatus] = useState(1);
	const [forwardEmail, setForwardEmail] = useState("");
	// Webhook
	const [webhookStatus, setWebhookStatus] = useState(1);
	const [webhookUrl, setWebhookUrl] = useState("");
	const [webhookSecret, setWebhookSecret] = useState("");
	const [webhookRetry, setWebhookRetry] = useState(0);
	// Forward rules
	const [ruleType, setRuleType] = useState(0);
	const [ruleEmail, setRuleEmail] = useState("");
	// S3
	const [bucket, setBucket] = useState("");
	const [region, setRegion] = useState("");
	const [endpoint, setEndpoint] = useState("");
	const [s3AccessKey, setS3AccessKey] = useState("");
	const [s3SecretKey, setS3SecretKey] = useState("");
	const [forcePathStyle, setForcePathStyle] = useState(1);
	const [customDomain, setCustomDomain] = useState("");
	// Turnstile
	const [siteKey, setSiteKey] = useState("");
	const [secretKey, setSecretKey] = useState("");
	const [regVerifyCount, setRegVerifyCount] = useState(1);
	const [loginVerifyCount, setLoginVerifyCount] = useState(1);
	const [addVerifyCount, setAddVerifyCount] = useState(1);
	// Notice
	const [notice, setNotice] = useState(1);
	const [noticeTitle, setNoticeTitle] = useState("");
	const [noticeContent, setNoticeContent] = useState("");
	const [noticeType, setNoticeType] = useState("info");
	const [noticeDuration, setNoticeDuration] = useState(0);
	const [noticePosition, setNoticePosition] = useState("top-right");
	const [noticeOffset, setNoticeOffset] = useState(0);
	const [noticeWidth, setNoticeWidth] = useState(400);
	// AI filter
	const [aiCodeFilter, setAiCodeFilter] = useState("");
	// OAuth
	const [oauthSwitch, setOauthSwitch] = useState(1);
	const [oauthClientId, setOauthClientId] = useState("");
	const [oauthClientSecret, setOauthClientSecret] = useState("");

	useEffect(() => {
		if (!modal) return;
		setTitle(setting.title ?? "");
		setMinEmailPrefix(setting.minEmailPrefix ?? 0);
		setEmailPrefixFilter((setting.emailPrefixFilter ?? []).join(","));
		setBgUrl(setting.background ?? "");
		setResendDomain((setting.domainList?.[0] ?? "").replace(/^@/, ""));
		setResendToken("");
		setBlackSubject(setting.blackSubject ?? "");
		setBlackContent(setting.blackContent ?? "");
		setBlackFrom(setting.blackFrom ?? "");
		setAutoCleanDays(setting.autoCleanDays ?? 0);
		setAutoCleanExclude(setting.autoCleanExclude ?? "");
		setTgBotStatus(setting.tgBotStatus ?? 1);
		setTgBotToken("");
		setTgChatId(setting.tgChatId ?? "");
		setTgMsgFrom(setting.tgMsgFrom ?? "only-name");
		setTgMsgTo(setting.tgMsgTo ?? "show");
		setTgMsgText(setting.tgMsgText ?? "hide");
		setForwardStatus(setting.forwardStatus ?? 1);
		setForwardEmail(setting.forwardEmail ?? "");
		setWebhookStatus(setting.webhookStatus ?? 1);
		setWebhookUrl(setting.webhookUrl ?? "");
		setWebhookSecret("");
		setWebhookRetry(setting.webhookRetry ?? 0);
		setRuleType(setting.ruleType ?? 0);
		setRuleEmail(setting.ruleEmail ?? "");
		setBucket(setting.bucket ?? "");
		setRegion(setting.region ?? "");
		setEndpoint(setting.endpoint ?? "");
		setS3AccessKey(setting.s3AccessKey ?? "");
		setS3SecretKey("");
		setForcePathStyle(setting.forcePathStyle ?? 1);
		setCustomDomain(setting.customDomain ?? "");
		setSiteKey(setting.siteKey ?? "");
		setSecretKey("");
		setRegVerifyCount(setting.regVerifyCount ?? 1);
		setLoginVerifyCount(setting.loginVerifyCount ?? 1);
		setAddVerifyCount(setting.addVerifyCount ?? 1);
		setNotice(setting.notice ?? 1);
		setNoticeTitle(setting.noticeTitle ?? "");
		setNoticeContent(setting.noticeContent ?? "");
		setNoticeType(setting.noticeType || "info");
		setNoticeDuration(setting.noticeDuration ?? 0);
		setNoticePosition(setting.noticePosition || "top-right");
		setNoticeOffset(setting.noticeOffset ?? 0);
		setNoticeWidth(setting.noticeWidth ?? 400);
		setAiCodeFilter(setting.aiCodeFilter ?? "");
		if (modal === "oauth-linuxdo") {
			setOauthSwitch(setting.linuxdoSwitch ?? 1);
			setOauthClientId(setting.linuxdoClientId ?? "");
			setOauthClientSecret("");
		} else if (modal === "oauth-github") {
			setOauthSwitch(setting.githubSwitch ?? 1);
			setOauthClientId(setting.githubClientId ?? "");
			setOauthClientSecret("");
		} else if (modal === "oauth-google") {
			setOauthSwitch(setting.googleSwitch ?? 1);
			setOauthClientId(setting.googleClientId ?? "");
			setOauthClientSecret("");
		}
	}, [modal, setting]);

	if (!modal) return null;

	const saveFields = async (patch: Partial<SystemSetting>) => {
		setSaving(true);
		try {
			await settingSet(patch);
			toast.success("Saved");
			onSaved();
			onClose();
		} finally {
			setSaving(false);
		}
	};

	const handleBgFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = async () => {
			if (typeof reader.result !== "string") return;
			setSaving(true);
			try {
				await setBackground(reader.result);
				toast.success("Background updated");
				onSaved();
				onClose();
			} finally {
				setSaving(false);
			}
		};
		reader.readAsDataURL(file);
	};

	const handleRemoveResend = async (domain: string) => {
		await saveFields({ resendTokens: { [domain]: "" } });
	};

	const labelClass =
		"mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300";

	return (
		<Dialog
			open={Boolean(modal)}
			onOpenChange={(open) => !open && onClose()}
			title={MODAL_TITLES[modal]}
		>
			{modal === "title" && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						saveFields({ title });
					}}
					className="space-y-4"
				>
					<div>
						<span className={labelClass}>Site Title</span>
						<Input value={title} onChange={(e) => setTitle(e.target.value)} />
					</div>
					<ModalFooter saving={saving} onClose={onClose} />
				</form>
			)}

			{modal === "emailPrefix" && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						saveFields({
							minEmailPrefix: Number(minEmailPrefix) || 0,
							emailPrefixFilter: emailPrefixFilter
								.split(",")
								.map((s) => s.trim())
								.filter(Boolean),
						});
					}}
					className="space-y-4"
				>
					<div>
						<span className={labelClass}>Minimum Prefix Length</span>
						<Input
							type="number"
							min={0}
							value={minEmailPrefix}
							onChange={(e) => setMinEmailPrefix(Number(e.target.value))}
						/>
					</div>
					<div>
						<span className={labelClass}>
							Blocked Prefixes (comma-separated)
						</span>
						<Input
							value={emailPrefixFilter}
							onChange={(e) => setEmailPrefixFilter(e.target.value)}
							placeholder="admin,root,support"
						/>
					</div>
					<ModalFooter saving={saving} onClose={onClose} />
				</form>
			)}

			{modal === "background" && (
				<div className="space-y-4">
					<div>
						<span className={labelClass}>Upload Image</span>
						<Input type="file" accept="image/*" onChange={handleBgFile} />
					</div>
					<form
						onSubmit={(e) => {
							e.preventDefault();
							saveFields({ background: bgUrl });
						}}
						className="space-y-3 border-t border-zinc-100 dark:border-zinc-800 pt-3"
					>
						<div>
							<span className={labelClass}>Or Image URL</span>
							<Input
								value={bgUrl}
								onChange={(e) => setBgUrl(e.target.value)}
								placeholder="https://..."
							/>
						</div>
						<ModalFooter saving={saving} onClose={onClose} />
					</form>
				</div>
			)}

			{modal === "resend" && (
				<div className="space-y-4">
					{Object.keys(setting.resendTokens ?? {}).length > 0 && (
						<div className="space-y-1.5 max-h-40 overflow-y-auto">
							{Object.entries(setting.resendTokens).map(([dom, tok]) => (
								<div
									key={dom}
									className="flex items-center justify-between rounded-md border border-zinc-200 dark:border-zinc-800 px-2.5 py-1.5 text-xs"
								>
									<div className="truncate">
										<span className="font-medium">{dom}</span>
										<span className="ml-2 text-zinc-400">
											{tok.slice(0, 8)}***
										</span>
									</div>
									<Button
										type="button"
										variant="ghost"
										size="sm"
										className="h-6 px-2 text-red-600"
										onClick={() => handleRemoveResend(dom)}
									>
										Remove
									</Button>
								</div>
							))}
						</div>
					)}
					<form
						onSubmit={(e) => {
							e.preventDefault();
							if (!resendDomain || !resendToken) return;
							saveFields({
								resendTokens: { [resendDomain]: resendToken },
							});
						}}
						className="space-y-3"
					>
						<div>
							<span className={labelClass}>Domain</span>
							<Input
								value={resendDomain}
								onChange={(e) => setResendDomain(e.target.value)}
								placeholder="example.com"
							/>
						</div>
						<div>
							<span className={labelClass}>Resend API Token</span>
							<Input
								type="password"
								value={resendToken}
								onChange={(e) => setResendToken(e.target.value)}
								placeholder="re_..."
							/>
						</div>
						<ModalFooter saving={saving} onClose={onClose} />
					</form>
				</div>
			)}

			{modal === "blacklist" && (
				<form
					onSubmit={async (e) => {
						e.preventDefault();
						setSaving(true);
						try {
							await setBlackList({ blackSubject, blackContent, blackFrom });
							toast.success("Saved");
							onSaved();
							onClose();
						} finally {
							setSaving(false);
						}
					}}
					className="space-y-3"
				>
					<div>
						<span className={labelClass}>
							Blocked Senders (comma-separated)
						</span>
						<Input
							value={blackFrom}
							onChange={(e) => setBlackFrom(e.target.value)}
							placeholder="spam@domain.com"
						/>
					</div>
					<div>
						<span className={labelClass}>
							Blocked Subjects (comma-separated)
						</span>
						<Input
							value={blackSubject}
							onChange={(e) => setBlackSubject(e.target.value)}
						/>
					</div>
					<div>
						<span className={labelClass}>Blocked Content Keywords</span>
						<Input
							value={blackContent}
							onChange={(e) => setBlackContent(e.target.value)}
						/>
					</div>
					<ModalFooter saving={saving} onClose={onClose} />
				</form>
			)}

			{modal === "autoClean" && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						saveFields({
							autoCleanDays: Math.max(0, Number(autoCleanDays) || 0),
							autoCleanExclude,
						});
					}}
					className="space-y-3"
				>
					<div>
						<span className={labelClass}>Retain Days (0 = disabled)</span>
						<Input
							type="number"
							min={0}
							value={autoCleanDays}
							onChange={(e) => setAutoCleanDays(Number(e.target.value))}
						/>
					</div>
					<div>
						<span className={labelClass}>
							Exclude Addresses (comma-separated)
						</span>
						<Input
							value={autoCleanExclude}
							onChange={(e) => setAutoCleanExclude(e.target.value)}
						/>
					</div>
					<ModalFooter saving={saving} onClose={onClose} />
				</form>
			)}

			{modal === "telegram" && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						const patch: Partial<SystemSetting> = {
							tgBotStatus,
							tgChatId,
							tgMsgFrom,
							tgMsgTo,
							tgMsgText,
						};
						if (tgBotToken.trim()) patch.tgBotToken = tgBotToken.trim();
						saveFields(patch);
					}}
					className="space-y-3"
				>
					<div className="flex items-center justify-between">
						<span className="text-xs font-medium">Enable Telegram Bot</span>
						<Switch
							checked={tgBotStatus === 0}
							onCheckedChange={(v) => setTgBotStatus(v ? 0 : 1)}
						/>
					</div>
					<div>
						<span className={labelClass}>Bot Token (leave blank to keep)</span>
						<Input
							type="password"
							value={tgBotToken}
							onChange={(e) => setTgBotToken(e.target.value)}
							placeholder={setting.tgBotToken || "123456:ABC..."}
						/>
					</div>
					<div>
						<span className={labelClass}>Chat IDs (comma-separated)</span>
						<Input
							value={tgChatId}
							onChange={(e) => setTgChatId(e.target.value)}
						/>
					</div>
					<div className="grid grid-cols-3 gap-2">
						<div>
							<span className={labelClass}>From</span>
							<select
								value={tgMsgFrom}
								onChange={(e) => setTgMsgFrom(e.target.value)}
								className="h-9 w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-transparent px-2 text-xs"
							>
								<option value="only-name">Name only</option>
								<option value="show">Show</option>
								<option value="hide">Hide</option>
							</select>
						</div>
						<div>
							<span className={labelClass}>To</span>
							<select
								value={tgMsgTo}
								onChange={(e) => setTgMsgTo(e.target.value)}
								className="h-9 w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-transparent px-2 text-xs"
							>
								<option value="show">Show</option>
								<option value="hide">Hide</option>
							</select>
						</div>
						<div>
							<span className={labelClass}>Text</span>
							<select
								value={tgMsgText}
								onChange={(e) => setTgMsgText(e.target.value)}
								className="h-9 w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-transparent px-2 text-xs"
							>
								<option value="hide">Hide</option>
								<option value="show">Show</option>
							</select>
						</div>
					</div>
					<ModalFooter saving={saving} onClose={onClose} />
				</form>
			)}

			{modal === "forwardEmail" && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						saveFields({ forwardStatus, forwardEmail });
					}}
					className="space-y-3"
				>
					<div className="flex items-center justify-between">
						<span className="text-xs font-medium">Enable Email Forwarding</span>
						<Switch
							checked={forwardStatus === 0}
							onCheckedChange={(v) => setForwardStatus(v ? 0 : 1)}
						/>
					</div>
					<div>
						<span className={labelClass}>Target Emails (comma-separated)</span>
						<Input
							value={forwardEmail}
							onChange={(e) => setForwardEmail(e.target.value)}
							placeholder="dest@example.com"
						/>
					</div>
					<ModalFooter saving={saving} onClose={onClose} />
				</form>
			)}

			{modal === "webhook" && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						const patch: Partial<SystemSetting> = {
							webhookStatus,
							webhookUrl,
							webhookRetry: Number(webhookRetry) || 0,
						};
						if (webhookSecret.trim())
							patch.webhookSecret = webhookSecret.trim();
						saveFields(patch);
					}}
					className="space-y-3"
				>
					<div className="flex items-center justify-between">
						<span className="text-xs font-medium">Enable Webhook</span>
						<Switch
							checked={webhookStatus === 0}
							onCheckedChange={(v) => setWebhookStatus(v ? 0 : 1)}
						/>
					</div>
					<div>
						<span className={labelClass}>Webhook URL</span>
						<Input
							value={webhookUrl}
							onChange={(e) => setWebhookUrl(e.target.value)}
							placeholder="https://..."
						/>
					</div>
					<div>
						<span className={labelClass}>Secret (leave blank to keep)</span>
						<Input
							type="password"
							value={webhookSecret}
							onChange={(e) => setWebhookSecret(e.target.value)}
						/>
					</div>
					<div>
						<span className={labelClass}>Retry Count</span>
						<Input
							type="number"
							min={0}
							max={5}
							value={webhookRetry}
							onChange={(e) => setWebhookRetry(Number(e.target.value))}
						/>
					</div>
					<ModalFooter saving={saving} onClose={onClose} />
				</form>
			)}

			{modal === "forwardRules" && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						saveFields({ ruleType, ruleEmail });
					}}
					className="space-y-3"
				>
					<div>
						<span className={labelClass}>Rule Mode</span>
						<select
							value={ruleType}
							onChange={(e) => setRuleType(Number(e.target.value))}
							className="h-9 w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 text-sm"
						>
							<option value={0}>Forward All</option>
							<option value={1}>Match Rules Only</option>
						</select>
					</div>
					<div>
						<span className={labelClass}>Rule Emails (comma-separated)</span>
						<Input
							value={ruleEmail}
							onChange={(e) => setRuleEmail(e.target.value)}
						/>
					</div>
					<ModalFooter saving={saving} onClose={onClose} />
				</form>
			)}

			{modal === "s3" && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						const patch: Partial<SystemSetting> = {
							bucket,
							region,
							endpoint,
							s3AccessKey,
							forcePathStyle,
							customDomain,
						};
						if (s3SecretKey.trim()) patch.s3SecretKey = s3SecretKey.trim();
						saveFields(patch);
					}}
					className="space-y-3"
				>
					<div className="grid grid-cols-2 gap-2">
						<div>
							<span className={labelClass}>Bucket</span>
							<Input
								value={bucket}
								onChange={(e) => setBucket(e.target.value)}
							/>
						</div>
						<div>
							<span className={labelClass}>Region</span>
							<Input
								value={region}
								onChange={(e) => setRegion(e.target.value)}
							/>
						</div>
					</div>
					<div>
						<span className={labelClass}>Endpoint</span>
						<Input
							value={endpoint}
							onChange={(e) => setEndpoint(e.target.value)}
							placeholder="https://s3.amazonaws.com"
						/>
					</div>
					<div className="grid grid-cols-2 gap-2">
						<div>
							<span className={labelClass}>Access Key</span>
							<Input
								value={s3AccessKey}
								onChange={(e) => setS3AccessKey(e.target.value)}
							/>
						</div>
						<div>
							<span className={labelClass}>Secret Key (blank = keep)</span>
							<Input
								type="password"
								value={s3SecretKey}
								onChange={(e) => setS3SecretKey(e.target.value)}
							/>
						</div>
					</div>
					<div>
						<span className={labelClass}>Custom Domain</span>
						<Input
							value={customDomain}
							onChange={(e) => setCustomDomain(e.target.value)}
							placeholder="https://cdn.example.com"
						/>
					</div>
					<div className="flex items-center justify-between">
						<span className="text-xs font-medium">Force Path Style</span>
						<Switch
							checked={forcePathStyle === 0}
							onCheckedChange={(v) => setForcePathStyle(v ? 0 : 1)}
						/>
					</div>
					<ModalFooter saving={saving} onClose={onClose} />
				</form>
			)}

			{modal === "turnstile" && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						const patch: Partial<SystemSetting> = {
							siteKey,
							regVerifyCount: Math.max(1, Number(regVerifyCount) || 1),
							loginVerifyCount: Math.max(1, Number(loginVerifyCount) || 1),
							addVerifyCount: Math.max(1, Number(addVerifyCount) || 1),
						};
						if (secretKey.trim()) patch.secretKey = secretKey.trim();
						saveFields(patch);
					}}
					className="space-y-3"
				>
					<div>
						<span className={labelClass}>Site Key</span>
						<Input
							value={siteKey}
							onChange={(e) => setSiteKey(e.target.value)}
						/>
					</div>
					<div>
						<span className={labelClass}>Secret Key (blank = keep)</span>
						<Input
							type="password"
							value={secretKey}
							onChange={(e) => setSecretKey(e.target.value)}
						/>
					</div>
					<div className="grid grid-cols-3 gap-2">
						<div>
							<span className={labelClass}>Reg Threshold</span>
							<Input
								type="number"
								min={1}
								value={regVerifyCount}
								onChange={(e) => setRegVerifyCount(Number(e.target.value))}
							/>
						</div>
						<div>
							<span className={labelClass}>Login Threshold</span>
							<Input
								type="number"
								min={1}
								value={loginVerifyCount}
								onChange={(e) => setLoginVerifyCount(Number(e.target.value))}
							/>
						</div>
						<div>
							<span className={labelClass}>Add Threshold</span>
							<Input
								type="number"
								min={1}
								value={addVerifyCount}
								onChange={(e) => setAddVerifyCount(Number(e.target.value))}
							/>
						</div>
					</div>
					<ModalFooter saving={saving} onClose={onClose} />
				</form>
			)}

			{modal === "notice" && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						saveFields({
							notice,
							noticeTitle,
							noticeContent,
							noticeType,
							noticeDuration: Number(noticeDuration) || 0,
							noticePosition,
							noticeOffset: Number(noticeOffset) || 0,
							noticeWidth: Number(noticeWidth) || 400,
						});
					}}
					className="space-y-3"
				>
					<div className="flex items-center justify-between">
						<span className="text-xs font-medium">Enable Notice Popup</span>
						<Switch
							checked={notice === 0}
							onCheckedChange={(v) => setNotice(v ? 0 : 1)}
						/>
					</div>
					<div>
						<span className={labelClass}>Title</span>
						<Input
							value={noticeTitle}
							onChange={(e) => setNoticeTitle(e.target.value)}
						/>
					</div>
					<div>
						<span className={labelClass}>Content</span>
						<textarea
							rows={3}
							value={noticeContent}
							onChange={(e) => setNoticeContent(e.target.value)}
							className="w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-transparent p-2 text-sm"
						/>
					</div>
					<div className="grid grid-cols-2 gap-2">
						<div>
							<span className={labelClass}>Type</span>
							<select
								value={noticeType}
								onChange={(e) => setNoticeType(e.target.value)}
								className="h-9 w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-transparent px-2 text-xs"
							>
								<option value="info">Info</option>
								<option value="success">Success</option>
								<option value="warning">Warning</option>
								<option value="error">Error</option>
							</select>
						</div>
						<div>
							<span className={labelClass}>Duration (ms, 0 = manual)</span>
							<Input
								type="number"
								min={0}
								value={noticeDuration}
								onChange={(e) => setNoticeDuration(Number(e.target.value))}
							/>
						</div>
					</div>
					<ModalFooter saving={saving} onClose={onClose} />
				</form>
			)}

			{modal === "aiCodeFilter" && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						saveFields({ aiCodeFilter });
					}}
					className="space-y-3"
				>
					<div>
						<span className={labelClass}>Filter Rules (comma-separated)</span>
						<Input
							value={aiCodeFilter}
							onChange={(e) => setAiCodeFilter(e.target.value)}
						/>
					</div>
					<ModalFooter saving={saving} onClose={onClose} />
				</form>
			)}

			{(modal === "oauth-linuxdo" ||
				modal === "oauth-github" ||
				modal === "oauth-google") && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						const prefix = modal.replace("oauth-", "") as
							| "linuxdo"
							| "github"
							| "google";
						const patch: Record<string, unknown> = {
							[`${prefix}Switch`]: oauthSwitch,
							[`${prefix}ClientId`]: oauthClientId,
						};
						if (oauthClientSecret.trim()) {
							patch[`${prefix}ClientSecret`] = oauthClientSecret.trim();
						}
						saveFields(patch as Partial<SystemSetting>);
					}}
					className="space-y-3"
				>
					<div className="flex items-center justify-between">
						<span className="text-xs font-medium">Enable OAuth Provider</span>
						<Switch
							checked={oauthSwitch === 0}
							onCheckedChange={(v) => setOauthSwitch(v ? 0 : 1)}
						/>
					</div>
					<div>
						<span className={labelClass}>Client ID</span>
						<Input
							value={oauthClientId}
							onChange={(e) => setOauthClientId(e.target.value)}
						/>
					</div>
					<div>
						<span className={labelClass}>Client Secret (blank = keep)</span>
						<Input
							type="password"
							value={oauthClientSecret}
							onChange={(e) => setOauthClientSecret(e.target.value)}
						/>
					</div>
					<ModalFooter saving={saving} onClose={onClose} />
				</form>
			)}
		</Dialog>
	);
}

function ModalFooter({
	saving,
	onClose,
}: {
	saving: boolean;
	onClose: () => void;
}) {
	return (
		<div className="flex justify-end gap-2 pt-2">
			<Button type="button" variant="ghost" size="sm" onClick={onClose}>
				Cancel
			</Button>
			<Button type="submit" size="sm" disabled={saving}>
				Save
			</Button>
		</div>
	);
}
