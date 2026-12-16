import { create } from "zustand";
import type { Account } from "@/shared/types/models";

interface AccountState {
	currentAccountId: number;
	currentAccount: Account | null;
	setCurrentAccount: (account: Account | null) => void;
	setCurrentAccountId: (accountId: number) => void;
}

export const useAccountStore = create<AccountState>((set) => ({
	currentAccountId: 0,
	currentAccount: null,
	setCurrentAccount: (account) =>
		set({
			currentAccount: account,
			currentAccountId: account?.accountId ?? 0,
		}),
	setCurrentAccountId: (currentAccountId) => set({ currentAccountId }),
}));
