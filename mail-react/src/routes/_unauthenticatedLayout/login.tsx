import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { login, register } from "@/entities/auth";
import { websiteConfig } from "@/entities/settings";
import { useSessionStore } from "@/shared/hooks/use-session";
import { useSettingStore } from "@/shared/hooks/use-setting";
import { useT } from "@/shared/lib/i18n";
import { cvtR2Url } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

export const Route = createFileRoute("/_unauthenticatedLayout/login")({
	component: LoginPage,
});

function LoginPage() {
	const t = useT();
	const navigate = useNavigate();
	const setToken = useSessionStore((s) => s.setToken);
	const settings = useSettingStore((s) => s.settings);
	const setSettings = useSettingStore((s) => s.setSettings);

	const [mode, setMode] = useState<"login" | "register">("login");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [regKey, setRegKey] = useState("");
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		websiteConfig()
			.then((cfg) => {
				setSettings(cfg);
				if (cfg.title) document.title = cfg.title;
			})
			.catch(() => {});
	}, [setSettings]);

	const bgUrl = settings.background ? cvtR2Url(settings.background) : "";

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!email.trim() || !password) return;
		setLoading(true);
		try {
			if (mode === "login") {
				const res = await login(email.trim(), password);
				setToken(res.token);
				navigate({ to: "/inbox" });
			} else {
				await register({
					email: email.trim(),
					password,
					regKey: regKey.trim() || undefined,
				});
				toast.success("Registered successfully, please sign in");
				setMode("login");
			}
		} finally {
			setLoading(false);
		}
	};

	return (
		<div
			className="flex min-h-svh items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4 bg-cover bg-center"
			style={bgUrl ? { backgroundImage: `url(${bgUrl})` } : undefined}
		>
			<div className="w-full max-w-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 p-6 shadow-lg backdrop-blur">
				<div className="mb-6 flex items-center gap-2.5">
					<img src="/mail.png" alt="Logo" className="h-8 w-8 object-contain" />
					<h1 className="text-lg font-semibold">
						{settings.title || "Cloud Mail"}
					</h1>
				</div>

				<form onSubmit={handleSubmit} className="space-y-4">
					<div>
						<label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
							{t("email")}
						</label>
						<Input
							type="email"
							required
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							placeholder="user@example.com"
						/>
					</div>

					<div>
						<label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
							{t("password")}
						</label>
						<Input
							type="password"
							required
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							placeholder="••••••••"
						/>
					</div>

					{mode === "register" && (
						<div>
							<label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
								{t("inviteCode")}
							</label>
							<Input
								value={regKey}
								onChange={(e) => setRegKey(e.target.value)}
								placeholder="Optional invite code"
							/>
						</div>
					)}

					<Button type="submit" className="w-full" disabled={loading}>
						{mode === "login" ? t("login") : t("register")}
					</Button>
				</form>

				{settings.register !== 1 && (
					<div className="mt-4 text-center text-xs text-zinc-500">
						<button
							type="button"
							onClick={() =>
								setMode((m) => (m === "login" ? "register" : "login"))
							}
							className="text-blue-600 hover:underline cursor-pointer"
						>
							{mode === "login" ? t("register") : t("login")}
						</button>
					</div>
				)}
			</div>
		</div>
	);
}
