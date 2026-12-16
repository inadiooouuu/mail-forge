import { http } from "@/shared/lib/axios";
import type { RegKey } from "@/shared/types/models";

export function regKeyList(params: Record<string, unknown>) {
	return http.get<unknown, { list: RegKey[]; total: number }>("/regKey/list", {
		params,
	});
}

export function regKeyAdd(form: Record<string, unknown>) {
	return http.post("/regKey/add", form);
}

export function regKeyDelete(regKeyIds: number[] | string) {
	const ids = Array.isArray(regKeyIds) ? regKeyIds.join(",") : regKeyIds;
	return http.delete(`/regKey/delete?regKeyIds=${ids}`);
}

export function regKeyClearNotUse() {
	return http.delete("/regKey/clearNotUse");
}

export function regKeyHistory(regKeyId: number) {
	return http.get<unknown, unknown[]>("/regKey/history", {
		params: { regKeyId },
	});
}
