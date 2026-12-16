import { Link } from "@tanstack/react-router";
import { useT } from "@/shared/lib/i18n";
import type { MenuItem } from "@/shared/types/menu";
import {
	SidebarGroup,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@/shared/ui/sidebar";

export interface SidebarNavProps {
	items: ReadonlyArray<MenuItem>;
	/** Renders a group label above the items (hidden while the rail is collapsed). */
	label?: string;
}

export function SidebarNav({ items, label }: SidebarNavProps) {
	const t = useT();
	const { isMobile, setOpenMobile } = useSidebar();

	const closeOnMobile = () => {
		if (isMobile) setOpenMobile(false);
	};

	return (
		<SidebarGroup>
			{label ? <SidebarGroupLabel>{label}</SidebarGroupLabel> : null}
			<SidebarMenu>
				{items.map((item) => (
					<SidebarMenuItem key={item.key}>
						<SidebarMenuButton
							asChild
							tooltip={t(item.titleKey)}
							isActive={item.isActive}
						>
							<Link
								to={item.url}
								onClick={closeOnMobile}
								data-testid={item.testId ?? `shared-sidebar-menu-${item.key}`}
							>
								{item.icon ? <item.icon /> : null}
								<span>{t(item.titleKey)}</span>
							</Link>
						</SidebarMenuButton>
					</SidebarMenuItem>
				))}
			</SidebarMenu>
		</SidebarGroup>
	);
}
