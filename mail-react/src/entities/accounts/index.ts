import { http } from "@/shared/lib/axios";
import type { Account } from "@/shared/types/models";

export function accountList(
	accountId: number,
	size: number,
	lastSort?: number | null,
) {
	return http.get<unknown, Account[]>("/account/list", {
		params: { accountId, size, lastSort },
	});
}

export function accountAdd(email: string, token?: string) {
	return http.post<unknown, Account & { addVerifyOpen?: boolean }>(
		"/account/add",
		{ email, token },
	);
}

export function accountSetName(accountId: number, name: string) {
	return http.put("/account/setName", { name, accountId });
}

export function accountDelete(accountId: number) {
	return http.delete("/account/delete", { params: { accountId } });
}

export function accountSetAllReceive(accountId: number) {
	return http.put("/account/setAllReceive", { accountId });
}

export function accountSetAsTop(accountId: number) {
	return http.put("/account/setAsTop", { accountId });
}
