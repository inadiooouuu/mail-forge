import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface ComposerInitialData {
	to?: string;
	subject?: string;
	content?: string;
	draftId?: number;
}

interface UiState {
	asideShow: boolean;
	accountShow: boolean;
	dark: boolean;
	composerOpen: boolean;
	composerData: ComposerInitialData | null;
	setAsideShow: (show: boolean) => void;
	toggleAside: () => void;
	setAccountShow: (show: boolean) => void;
	setDark: (dark: boolean) => void;
	openComposer: (data?: ComposerInitialData | null) => void;
	closeComposer: () => void;
}

export const useUiStore = create<UiState>()(
	persist(
		(set) => ({
			asideShow: typeof window !== "undefined" ? window.innerWidth > 1024 : true,
			accountShow: typeof window !== "undefined" ? window.innerWidth > 767 : true,
			dark: false,
			composerOpen: false,
			composerData: null,
			setAsideShow: (asideShow) => set({ asideShow }),
			toggleAside: () => set((s) => ({ asideShow: !s.asideShow })),
			setAccountShow: (accountShow) => set({ accountShow }),
			setDark: (dark) => set({ dark }),
			openComposer: (data = null) =>
				set({ composerOpen: true, composerData: data }),
			closeComposer: () => set({ composerOpen: false, composerData: null }),
		}),
		{
			name: "ui-store",
			partialize: (state) => ({
				accountShow: state.accountShow,
				dark: state.dark,
			}),
		},
	),
);
