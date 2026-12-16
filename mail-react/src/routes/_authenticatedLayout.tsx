import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
	createFileRoute,
	Outlet,
	redirect,
	useNavigate,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { loginUserInfo } from "@/entities/my";
import { websiteConfig } from "@/entities/settings";
import { ComposeFab } from "@/features/composer/compose-fab";
import { EmailComposerModal } from "@/features/composer/email-composer-modal";
import { useAccountStore } from "@/shared/hooks/use-account";
import { useSessionStore } from "@/shared/hooks/use-session";
import { useSettingStore } from "@/shared/hooks/use-setting";
import { useUiStore } from "@/shared/hooks/use-ui";
import { useUserStore } from "@/shared/hooks/use-user";
import { useViewAsStore } from "@/shared/hooks/use-view-as";
import { inboxWs, isAutoRefreshEnabled } from "@/shared/lib/ws-client";
import { SidebarInset, SidebarProvider } from "@/shared/ui/sidebar";
import { Header } from "@/widgets/header";
import { Sidebar } from "@/widgets/sidebar";

export const Route = createFileRoute("/_authenticatedLayout")({
	beforeLoad: () => {
		const { token } = useSessionStore.getState();
		if (!token) {
			throw redirect({ to: "/login" });
		}
	},
	component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const token = useSessionStore((s) => s.token);
	const setUser = useUserStore((s) => s.setUser);
	const setSettings = useSettingStore((s) => s.setSettings);
	const autoRefresh = useSettingStore((s) => s.settings.autoRefresh);
	const setCurrentAccount = useAccountStore((s) => s.setCurrentAccount);
	const currentAccountId = useAccountStore((s) => s.currentAccountId);
	const viewAsUser = useViewAsStore((s) => s.viewAsUser);
	const dark = useUiStore((s) => s.dark);

	const { data: bootstrap } = useQuery({
		queryKey: ["bootstrap", token],
		enabled: Boolean(token),
		staleTime: 60_000,
		queryFn: async () => {
			const [settings, user] = await Promise.all([
				websiteConfig(),
				loginUserInfo(),
			]);
			return { settings, user };
		},
	});

	useEffect(() => {
		if (!token) {
			navigate({ to: "/login" });
		}
	}, [token, navigate]);

	useEffect(() => {
		document.documentElement.classList.toggle("dark", dark);
	}, [dark]);

	useEffect(() => {
		if (!bootstrap) return;
		setSettings(bootstrap.settings);
		if (bootstrap.settings.title) {
			document.title = bootstrap.settings.title;
		}
		setUser(bootstrap.user);
		if (!currentAccountId && !viewAsUser && bootstrap.user?.account) {
			setCurrentAccount(bootstrap.user.account);
		}
	}, [
		bootstrap,
		setSettings,
		setUser,
		setCurrentAccount,
		currentAccountId,
		viewAsUser,
	]);

	useEffect(() => {
		if (!token) return;
		inboxWs.start({
			isEnabled: () => isAutoRefreshEnabled(autoRefresh),
			onMessage: () => {
				queryClient.invalidateQueries({ queryKey: ["emails", "inbox"] });
			},
			onReconnect: () => {
				queryClient.invalidateQueries({ queryKey: ["emails", "inbox"] });
			},
		});
		return () => inboxWs.stop();
	}, [token, autoRefresh, queryClient]);

	return (
		<SidebarProvider className="h-svh overflow-hidden bg-background text-foreground">
			<Sidebar />
			<SidebarInset>
				<Header />
				<main className="flex flex-1 flex-col min-w-0 overflow-y-auto bg-neutral-100 dark:bg-background">
					<div className="grow px-7 py-9">
						<Outlet />
					</div>
				</main>
			</SidebarInset>
			<ComposeFab />
			<EmailComposerModal />
		</SidebarProvider>
	);
}
