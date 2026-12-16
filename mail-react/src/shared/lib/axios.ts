import axios, { type AxiosRequestConfig } from "axios";
import { toast } from "sonner";
import { env } from "@/app/env";
import { useSessionStore } from "@/shared/hooks/use-session";
import { useSettingStore } from "@/shared/hooks/use-setting";
import { useViewAsStore } from "@/shared/hooks/use-view-as";

declare module "axios" {
	export interface AxiosRequestConfig {
		noMsg?: boolean;
	}
}

export const http = axios.create({
	baseURL: env.VITE_BASE_URL,
});

http.interceptors.request.use((config) => {
	const token = useSessionStore.getState().token;
	const { lang } = useSettingStore.getState();
	if (token) {
		config.headers.Authorization = token;
	}
	const viewAsUser = useViewAsStore.getState().viewAsUser;
	if (viewAsUser) {
		config.headers["X-View-As-User-Id"] = String(viewAsUser.userId);
	}
	config.headers["accept-language"] = lang;
	return config;
});

http.interceptors.response.use(
	(res) => {
		const noMsg = (res.config as AxiosRequestConfig).noMsg;
		const payload = res.data;

		if (noMsg) {
			return payload.code === 200
				? Promise.resolve(payload.data)
				: Promise.reject(payload);
		}

		if (payload.code === 401) {
			toast.error(payload.message || "Unauthorized");
			useSessionStore.getState().clearLocalSession();
			window.location.assign("/login");
			return Promise.reject(payload);
		}

		if (payload.code === 403) {
			toast.warning(payload.message || "Forbidden");
			return Promise.reject(payload);
		}

		if (payload.code !== 200) {
			toast.error(payload.message || "Request failed");
			return Promise.reject(payload);
		}

		return Promise.resolve(payload.data);
	},
	(error) => {
		if (error?.response?.status === 403) {
			window.location.reload();
			return Promise.reject(error);
		}

		const noMsg = error?.config?.noMsg;
		if (!noMsg) {
			if (error?.message?.includes("Network Error")) {
				toast.error("Network error");
			} else if (error?.code === "ECONNABORTED") {
				toast.error("Request timeout");
			} else if (error?.response) {
				toast.error("Server is busy, please try again");
			} else {
				toast.error("Request failed");
			}
		}

		return Promise.reject(error);
	},
);
