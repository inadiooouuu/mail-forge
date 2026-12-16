import { http } from "@/shared/lib/axios";
import type { CursorEmailParams } from "@/shared/types/api";
import type { Email } from "@/shared/types/models";

export interface EmailListResponse {
	list: Email[];
	total?: number;
	latestEmail?: Email;
}

export function emailList(params: CursorEmailParams) {
	return http.get<unknown, EmailListResponse>("/email/list", { params });
}

export function emailDelete(emailIds: number[] | string) {
	const ids = Array.isArray(emailIds) ? emailIds.join(",") : emailIds;
	return http.delete(`/email/delete?emailIds=${ids}`);
}

export function emailLatest(
	emailId: number,
	accountId: number,
	allReceive?: number,
) {
	return http.get<unknown, Email[]>("/email/latest", {
		params: { emailId, accountId, allReceive },
		noMsg: true,
		timeout: 35_000,
	});
}

export function emailRead(emailIds: number[]) {
	return http.put("/email/read", { emailIds });
}

export function emailSend(
	form: Record<string, unknown>,
	onProgress?: (progressEvent: { loaded: number; total?: number }) => void,
) {
	return http.post("/email/send", form, {
		onUploadProgress: onProgress,
		noMsg: true,
	});
}
