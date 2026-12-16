import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { create } from "zustand";
import { accountList } from "@/entities/accounts";
import { useAccountStore } from "@/shared/hooks/use-account";
import { useUserStore } from "@/shared/hooks/use-user";
import type { User } from "@/shared/types/models";

interface ViewAsState {
	viewAsUser: User | null;
	setViewAsUser: (user: User | null) => void;
	clearViewAsUser: () => void;
}

// ponytail: in-memory only — a reload drops impersonation, which is the safe default.
export const useViewAsStore = create<ViewAsState>((set) => ({
	viewAsUser: null,
	setViewAsUser: (viewAsUser) => set({ viewAsUser }),
	clearViewAsUser: () => set({ viewAsUser: null }),
}));

/** Switch view-as target, load that user's first account, and reset to self when null/self is chosen. */
export function useApplyViewAs() {
	const setViewAsUser = useViewAsStore((s) => s.setViewAsUser);
	const setCurrentAccount = useAccountStore((s) => s.setCurrentAccount);
	const queryClient = useQueryClient();
	const navigate = useNavigate();

	return async (next: User | null) => {
		const sessionUser = useUserStore.getState().user;
		const isSelf = !next || next.userId === sessionUser?.userId;
		setViewAsUser(isSelf ? null : next);
		setCurrentAccount(isSelf ? (sessionUser?.account ?? null) : null);
		queryClient.invalidateQueries({ queryKey: ["accounts"] });
		queryClient.invalidateQueries({ queryKey: ["emails"] });
		queryClient.invalidateQueries({ queryKey: ["all-emails"] });
		if (!isSelf) {
			try {
				const accounts = await accountList(0, 50, null);
				if (accounts?.[0]) setCurrentAccount(accounts[0]);
			} catch {
				// No mailbox for target user: composer shows no active sender account.
			}
		}
		navigate({ to: "/inbox" });
	};
}
