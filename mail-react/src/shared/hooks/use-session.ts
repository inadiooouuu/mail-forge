import { create } from "zustand";

const TOKEN_KEY = "token";

interface SessionState {
	token: string | null;
	setToken: (token: string) => void;
	clearLocalSession: () => void;
}

// ponytail: single localStorage token (matches mail-worker). Add refresh-token queue if backend adds /auth/refresh.
export const useSessionStore = create<SessionState>((set) => ({
	token: typeof window !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null,
	setToken: (token) => {
		localStorage.setItem(TOKEN_KEY, token);
		set({ token });
	},
	clearLocalSession: () => {
		localStorage.removeItem(TOKEN_KEY);
		set({ token: null });
	},
}));
