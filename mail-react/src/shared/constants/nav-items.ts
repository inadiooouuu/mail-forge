import {
	BarChart3,
	FileText,
	Inbox,
	KeyRound,
	Lock,
	MailSearch,
	Send,
	Settings,
	Sliders,
	Star,
	Users,
} from "lucide-react";
import { PathAuthorizer } from "@/shared/lib/authorization";
import type { MenuItem } from "@/shared/types/menu";

const compact = (
	items: ReadonlyArray<MenuItem | null>,
): ReadonlyArray<MenuItem> =>
	items.filter((item): item is MenuItem => item !== null);

/** Mailbox shortcuts: always visible above the Manage group. */
export function mailNavItems(): ReadonlyArray<MenuItem> {
	return compact([
		{
			key: "inbox",
			titleKey: "inbox",
			url: "/inbox",
			icon: Inbox,
			activeUrls: ["/inbox/messages"],
		},
		PathAuthorizer.authorize("/sent")
			? {
					key: "sent",
					titleKey: "sent",
					url: "/sent",
					icon: Send,
					activeUrls: ["/sent/messages"],
				}
			: null,
		PathAuthorizer.authorize("/drafts")
			? { key: "drafts", titleKey: "drafts", url: "/drafts", icon: FileText }
			: null,
		{
			key: "starred",
			titleKey: "starred",
			url: "/starred",
			icon: Star,
			activeUrls: ["/starred/messages"],
		},
	]);
}

/** Admin pages, rendered under the "Manage" group label. */
export function manageNavItems(): ReadonlyArray<MenuItem> {
	return compact([
		PathAuthorizer.authorize("/dashboard")
			? {
					key: "dashboard",
					titleKey: "analytics",
					url: "/dashboard",
					icon: BarChart3,
				}
			: null,
		PathAuthorizer.authorize("/all-users")
			? {
					key: "all-users",
					titleKey: "allUsers",
					url: "/all-users",
					icon: Users,
				}
			: null,
		PathAuthorizer.authorize("/all-mail")
			? {
					key: "all-mail",
					titleKey: "allMail",
					url: "/all-mail",
					icon: MailSearch,
				}
			: null,
		PathAuthorizer.authorize("/role")
			? { key: "role", titleKey: "permissions", url: "/role", icon: Lock }
			: null,
		PathAuthorizer.authorize("/invite-code")
			? {
					key: "invite-code",
					titleKey: "inviteCode",
					url: "/invite-code",
					icon: KeyRound,
				}
			: null,
	]);
}

/** Account-wide pages, pinned above the sidebar user footer. */
export function footerNavItems(): ReadonlyArray<MenuItem> {
	return compact([
		{ key: "settings", titleKey: "settings", url: "/settings", icon: Settings },
		PathAuthorizer.authorize("/system-settings")
			? {
					key: "system-settings",
					titleKey: "systemSettings",
					url: "/system-settings",
					icon: Sliders,
				}
			: null,
	]);
}

/** Every page the acting user may open, for the search menu. */
export function allNavItems(): ReadonlyArray<MenuItem> {
	return [...mailNavItems(), ...manageNavItems(), ...footerNavItems()];
}
