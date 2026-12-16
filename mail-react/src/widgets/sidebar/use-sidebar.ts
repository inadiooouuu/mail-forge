import { useLocation } from "@tanstack/react-router";
import {
	footerNavItems,
	mailNavItems,
	manageNavItems,
} from "@/shared/constants/nav-items";
import { useSettingStore } from "@/shared/hooks/use-setting";
import type { MenuItem } from "@/shared/types/menu";

/** Lights up the item whose `url` (or any `activeUrls` entry) matches the current page. */
export function mapWithActiveState(
	items: ReadonlyArray<MenuItem>,
	pathname: string,
): ReadonlyArray<MenuItem> {
	return items.map((item) => ({
		...item,
		isActive:
			item.url === pathname || Boolean(item.activeUrls?.includes(pathname)),
	}));
}

/**
 * Everything the sidebar shell renders. Not memoized on purpose: the authorizer
 * reads the store at call time, so a re-render is what keeps view-as and role
 * changes fresh.
 */
export function useSidebar() {
	const { pathname } = useLocation();
	const title = useSettingStore((s) => s.settings.title);

	return {
		title: title || "Cloud Mail",
		mailItems: mapWithActiveState(mailNavItems(), pathname),
		manageItems: mapWithActiveState(manageNavItems(), pathname),
		footerItems: mapWithActiveState(footerNavItems(), pathname),
	};
}
