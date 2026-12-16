import { http } from "@/shared/lib/axios";
import type { Role } from "@/shared/types/models";

export function roleAdd(params: Record<string, unknown>) {
	return http.post("/role/add", params);
}

export function rolePermTree() {
	return http.get<unknown, unknown[]>("/role/tree");
}

export function roleRoleList() {
	return http.get<unknown, Role[]>("/role/list");
}

export function roleSet(params: Record<string, unknown>) {
	return http.put("/role/set", params);
}

export function roleDelete(roleId: number) {
	return http.delete("/role/delete", { params: { roleId } });
}

export function roleSetDef(roleId: number) {
	return http.put("/role/setDefault", { roleId });
}

export function roleSelectUse() {
	return http.get<unknown, Role[]>("/role/selectUse");
}
