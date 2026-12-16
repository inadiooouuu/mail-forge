import { http } from "@/shared/lib/axios";
import type { SystemSetting, WebsiteConfig } from "@/shared/types/models";

export function settingSet(setting: Partial<SystemSetting>) {
	return http.put("/setting/set", setting);
}

export function settingQuery() {
	return http.get<unknown, SystemSetting>("/setting/query");
}

export function websiteConfig() {
	return http.get<unknown, WebsiteConfig>("/setting/websiteConfig");
}

export function setBackground(background: string) {
	return http.put("/setting/setBackground", { background });
}

export function deleteBackground() {
	return http.delete("/setting/deleteBackground");
}

export function setBlackList(params: Record<string, unknown>) {
	return http.put("/setting/setBlacklist", params);
}
