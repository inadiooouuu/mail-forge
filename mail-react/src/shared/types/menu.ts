import type { LucideIcon } from "lucide-react";
import type { I18nKey } from "@/shared/lib/i18n";

export interface MenuItem {
	key: string;
	titleKey: I18nKey;
	url: string;
	icon?: LucideIcon;
	/** Extra paths that must light this item up (e.g. `/inbox/messages`). */
	activeUrls?: ReadonlyArray<string>;
	/** Filled by `mapWithActiveState`; never set by the menu definition. */
	isActive?: boolean;
	testId?: string;
}
