import { Link } from "@tanstack/react-router";
import { useT } from "@/shared/lib/i18n";
import {
	Sidebar as SidebarBase,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
	SidebarRail,
	useSidebar as useSidebarUi,
} from "@/shared/ui/sidebar";
import { SidebarAccountSwitcher } from "./sidebar-account-switcher";
import { SidebarNav } from "./sidebar-nav";
import { SidebarSearchMenu } from "./sidebar-search-menu";
import { SidebarUserMenu } from "./sidebar-user-menu";
import { useSidebar } from "./use-sidebar";

export function Sidebar() {
	const t = useT();
	const { title, mailItems, manageItems, footerItems } = useSidebar();
	const { setOpenMobile } = useSidebarUi();

	const closeOnMobile = () => setOpenMobile(false);

	return (
		<SidebarBase
			collapsible="icon"
			className="group-data-[collapsible=icon]:rounded-lg group-data-[collapsible=icon]:border-r-0"
		>
			<SidebarHeader className="mb-2 p-0">
				<div className="flex h-16 items-center border-b px-4 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-2">
					<Link
						to="/inbox"
						onClick={closeOnMobile}
						className="flex min-w-0 items-center gap-2.5"
					>
						<img
							src="/mail.png"
							alt="Logo"
							className="h-6 w-6 rounded-md object-contain"
						/>
						<span className="truncate text-[15px] font-semibold tracking-tight group-data-[collapsible=icon]:hidden">
							{title}
						</span>
					</Link>
				</div>
			</SidebarHeader>

			<SidebarHeader className="mb-2">
				<SidebarSearchMenu />
			</SidebarHeader>

			<SidebarContent className="hide-scrollbar">
				<SidebarAccountSwitcher />
				<SidebarNav items={mailItems} />
				{manageItems.length > 0 && (
					<SidebarNav items={manageItems} label={t("manage")} />
				)}
			</SidebarContent>

			<SidebarFooter className="p-0">
				<SidebarNav items={footerItems} />
				<SidebarUserMenu />
			</SidebarFooter>

			<SidebarRail />
		</SidebarBase>
	);
}
