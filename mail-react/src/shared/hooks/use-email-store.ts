import { create } from "zustand";
import { persist } from "zustand/middleware";
import { proxyEmailImages, sanitizeEmailHtml } from "@/shared/lib/email-html";
import type { Email } from "@/shared/types/models";

export interface ContentData {
	email: Email | null;
	delType: "logic" | "physics" | null;
	showStar: boolean;
	showReply: boolean;
	showUnread: boolean;
}

export interface EmailSearchParams {
	text: string;
	type: string;
	startDate: string;
	endDate: string;
}

interface EmailStoreState {
	contentData: ContentData;
	detailMap: Record<number, Email>;
	searchParams: EmailSearchParams;
	setContentData: (data: Partial<ContentData>) => void;
	setSearchParams: (params: Partial<EmailSearchParams>) => void;
	resetSearchParams: () => void;
	applyFullList: (list: Email[]) => void;
	toContentEmail: (email: Email) => Email;
	markDetailRead: (emailId: number) => void;
}

const DEFAULT_SEARCH: EmailSearchParams = {
	text: "",
	type: "subject",
	startDate: "",
	endDate: "",
};

export const useEmailStore = create<EmailStoreState>()(
	persist(
		(set, get) => ({
			contentData: {
				email: null,
				delType: null,
				showStar: true,
				showReply: true,
				showUnread: false,
			},
			detailMap: {},
			searchParams: DEFAULT_SEARCH,
			setContentData: (data) =>
				set((state) => ({
					contentData: { ...state.contentData, ...data },
				})),
			setSearchParams: (params) =>
				set((state) => ({
					searchParams: { ...state.searchParams, ...params },
				})),
			resetSearchParams: () => set({ searchParams: DEFAULT_SEARCH }),
			applyFullList: (list) => {
				if (!list?.length) return;
				const state = get();
				const currentId = state.contentData.email?.emailId;
				const nextMap = { ...state.detailMap };
				let nextContentEmail = state.contentData.email;

				for (const raw of list) {
					if (!raw?.emailId) continue;
					const item: Email = {
						...raw,
						attList: raw.attList ?? [],
						content: raw.content
							? proxyEmailImages(sanitizeEmailHtml(raw.content), raw.emailId)
							: raw.content,
					};
					const prev = nextMap[item.emailId];
					const keepRead =
						prev?.unread === 1 ||
						(currentId === item.emailId &&
							state.contentData.email?.unread === 1);
					if (keepRead) {
						item.unread = 1;
					}
					nextMap[item.emailId] = item;
					if (currentId && item.emailId === currentId) {
						nextContentEmail = item;
					}
				}

				set({
					detailMap: nextMap,
					contentData: { ...state.contentData, email: nextContentEmail },
				});
			},
			toContentEmail: (email) => {
				const cached = email?.emailId ? get().detailMap[email.emailId] : null;
				if (cached) return cached;
				return {
					...email,
					emailId: email?.emailId || 0,
					content: "",
					text: "",
					attList: [],
					recipient: email?.recipient || "[]",
				};
			},
			markDetailRead: (emailId) =>
				set((state) => {
					const existing = state.detailMap[emailId];
					const nextMap = existing
						? { ...state.detailMap, [emailId]: { ...existing, unread: 1 } }
						: state.detailMap;
					const nextEmail =
						state.contentData.email?.emailId === emailId
							? { ...state.contentData.email, unread: 1 }
							: state.contentData.email;
					return {
						detailMap: nextMap,
						contentData: { ...state.contentData, email: nextEmail },
					};
				}),
		}),
		{
			name: "email-store",
			partialize: (state) => ({ contentData: state.contentData }),
		},
	),
);
