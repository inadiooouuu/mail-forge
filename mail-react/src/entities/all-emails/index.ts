import { http } from "@/shared/lib/axios";
import type { Email } from "@/shared/types/models";

export function allEmailList(params: Record<string, unknown>) {
	return http.get<unknown, { list: Email[]; total?: number }>(
		"/allEmail/list",
		{ params },
	);
}

export function allEmailDelete(emailIds: number[] | string) {
	const ids = Array.isArray(emailIds) ? emailIds.join(",") : emailIds;
	return http.delete(`/allEmail/delete?emailIds=${ids}`);
}

export function allEmailBatchDelete(params: Record<string, unknown>) {
	return http.delete("/allEmail/batchDelete", { params });
}

export function allEmailLatest(emailId: number) {
	return http.get<unknown, Email[]>("/allEmail/latest", {
		params: { emailId },
		noMsg: true,
		timeout: 35_000,
	});
}
