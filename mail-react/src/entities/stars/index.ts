import { http } from "@/shared/lib/axios";
import type { Email } from "@/shared/types/models";

export function starAdd(emailId: number) {
	return http.post("/star/add", { emailId });
}

export function starCancel(emailId: number) {
	return http.delete("/star/cancel", { params: { emailId } });
}

export function starList(emailId: number, size: number, full: 0 | 1) {
	return http.get<unknown, { list: Email[] }>("/star/list", {
		params: { emailId, size, full },
	});
}
