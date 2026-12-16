import { useNavigate } from "@tanstack/react-router";
import { LogOut, Moon, MoreHorizontal, Sun } from "lucide-react";
import { useState } from "react";
import { logout } from "@/entities/auth";
import { useSessionStore } from "@/shared/hooks/use-session";
import { useUiStore } from "@/shared/hooks/use-ui";
import { useUserStore } from "@/shared/hooks/use-user";
import { useViewAsStore } from "@/shared/hooks/use-view-as";
import { useT } from "@/shared/lib/i18n";
import { formatInitials } from "@/shared/lib/utils";
import { useSidebar } from "@/shared/ui/sidebar";

/** Footer identity block: theme switch and sign out. */
export function SidebarUserMenu() {
	const t = useT();
	const navigate = useNavigate();
	const { setOpenMobile } = useSidebar();

	const user = useUserStore((s) => s.user);
	const clearUser = useUserStore((s) => s.clearUser);
	const clearViewAsUser = useViewAsStore((s) => s.clearViewAsUser);
	const clearLocalSession = useSessionStore((s) => s.clearLocalSession);
	const dark = useUiStore((s) => s.dark);
	const setDark = useUiStore((s) => s.setDark);

	const [open, setOpen] = useState(false);

	const handleLogout = async () => {
		try {
			await logout();
		} finally {
			clearViewAsUser();
			clearLocalSession();
			clearUser();
			setOpenMobile(false);
			navigate({ to: "/login" });
		}
	};

	return (
		<div className="p-3">
			<div className="relative">
				<button
					type="button"
					onClick={() => setOpen((v) => !v)}
					className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
					aria-label="User menu"
				>
					<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-200 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
						{formatInitials(user?.email)}
					</span>
					<span className="min-w-0 flex-1">
						<span className="block truncate text-sm font-medium">
							{user?.name || "User"}
						</span>
						<span className="block truncate text-xs text-zinc-500">
							{user?.email}
						</span>
					</span>
					<MoreHorizontal className="h-4 w-4 shrink-0 text-zinc-500" />
				</button>

				{open && (
					<div className="absolute right-0 bottom-full left-0 z-50 mb-2 origin-bottom rounded-xl border border-zinc-200 bg-white p-2 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
						<button
							type="button"
							onClick={() => {
								setDark(!dark);
								setOpen(false);
							}}
							className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
						>
							{dark ? (
								<Sun className="h-4 w-4" />
							) : (
								<Moon className="h-4 w-4" />
							)}
							<span>{dark ? "Light mode" : "Dark mode"}</span>
						</button>
						<button
							type="button"
							onClick={handleLogout}
							className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
						>
							<LogOut className="h-4 w-4" />
							<span>{t("logOut")}</span>
						</button>
					</div>
				)}
			</div>
		</div>
	);
}
