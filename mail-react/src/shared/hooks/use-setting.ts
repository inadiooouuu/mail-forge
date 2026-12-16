import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { WebsiteConfig } from "@/shared/types/models";

export type Lang = "en";

interface SettingState {
	domainList: string[];
	settings: WebsiteConfig;
	lang: Lang;
	setSettings: (settings: WebsiteConfig) => void;
	setLang: (lang: Lang) => void;
}

export const useSettingStore = create<SettingState>()(
	persist(
		(set) => ({
			domainList: [],
			settings: {
				title: "Cloud Mail",
				r2Domain: "",
				loginOpacity: 1,
				domainList: [],
			},
			lang: "en",
			setSettings: (settings) =>
				set({
					settings,
					domainList: settings.domainList ?? [],
				}),
			setLang: (lang) => set({ lang }),
		}),
		{
			name: "setting-store",
			partialize: (state) => ({ lang: state.lang }),
		},
	),
);
