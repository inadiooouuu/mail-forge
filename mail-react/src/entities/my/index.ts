import { http } from "@/shared/lib/axios";
import type { User } from "@/shared/types/models";

export function loginUserInfo() {
	return http.get<unknown, User>("/my/loginUserInfo");
}

export function resetPassword(password: string) {
	return http.put("/my/resetPassword", { password });
}

export function userDelete() {
	return http.delete("/my/delete");
}
