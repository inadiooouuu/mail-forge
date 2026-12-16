import { http } from "@/shared/lib/axios";

export function login(email: string, password: string, token?: string) {
	return http.post<unknown, { token: string }>("/login", {
		email,
		password,
		token,
	});
}

export function logout() {
	return http.delete("/logout");
}

export function register(form: {
	email: string;
	password: string;
	regKey?: string;
	token?: string;
}) {
	return http.post("/register", form);
}

export function oauthLinuxDoLogin(code: string, redirectUri: string) {
	return http.post<unknown, { token: string }>("/oauth/linuxDo/login", {
		code,
		redirectUri,
	});
}

export function oauthGithubLogin(code: string, redirectUri: string) {
	return http.post<unknown, { token: string }>("/oauth/github/login", {
		code,
		redirectUri,
	});
}

export function oauthGoogleLogin(code: string, redirectUri: string) {
	return http.post<unknown, { token: string }>("/oauth/google/login", {
		code,
		redirectUri,
	});
}

export function oauthBindUser(form: Record<string, unknown>) {
	return http.put("/oauth/bindUser", form);
}
