import { env } from "@/app/env";

const HEARTBEAT_MS = 25_000;
const RECONNECT_MAX_MS = 30_000;
const PULL_DEBOUNCE_MS = 150;
const CLOSE_UNAUTHORIZED = 4401;

export function isAutoRefreshEnabled(value?: number): boolean {
	return Number(value) !== 1;
}

export interface WsClientOptions {
	isEnabled?: () => boolean;
	onMessage?: (payload: unknown) => void;
	onReconnect?: () => void;
}

export function createWsClient(scope: "inbox" | "all-email") {
	let options: WsClientOptions | null = null;
	let socket: WebSocket | null = null;
	let heartbeatTimer: number | null = null;
	let reconnectTimer: number | null = null;
	let pullTimer: number | null = null;
	let connected = false;
	let hasConnected = false;
	let listenersBound = false;
	let sessionToken = "";
	let authRejected = false;
	let reconnectAttempt = 0;

	function getToken(): string {
		return localStorage.getItem("token") || "";
	}

	function shouldConnect(): boolean {
		return Boolean(
			options && getToken() && options.isEnabled?.() && !authRejected,
		);
	}

	function getWsUrl(): string {
		const token = getToken();
		if (!token) return "";
		const base = env.VITE_BASE_URL || "/api";
		const httpUrl = new URL(base, window.location.origin);
		const protocol = httpUrl.protocol === "https:" ? "wss:" : "ws:";
		const wsUrl = new URL(`${protocol}//${httpUrl.host}/realtime`);
		wsUrl.searchParams.set("token", token);
		if (scope !== "inbox") {
			wsUrl.searchParams.set("scope", scope);
		}
		return wsUrl.toString();
	}

	function clearHeartbeat() {
		if (heartbeatTimer !== null) {
			window.clearInterval(heartbeatTimer);
			heartbeatTimer = null;
		}
	}

	function clearReconnectTimer() {
		if (reconnectTimer !== null) {
			window.clearTimeout(reconnectTimer);
			reconnectTimer = null;
		}
	}

	function clearPullTimer() {
		if (pullTimer !== null) {
			window.clearTimeout(pullTimer);
			pullTimer = null;
		}
	}

	function sendHeartbeat() {
		if (socket?.readyState === WebSocket.OPEN) {
			socket.send(JSON.stringify({ type: "ping" }));
		}
	}

	function schedulePull() {
		if (!options?.onReconnect) return;
		clearPullTimer();
		pullTimer = window.setTimeout(() => {
			pullTimer = null;
			options?.onReconnect?.();
		}, PULL_DEBOUNCE_MS);
	}

	function scheduleReconnect() {
		if (!shouldConnect() || reconnectTimer !== null) return;
		const delay = Math.min(1_000 * 2 ** reconnectAttempt, RECONNECT_MAX_MS);
		reconnectAttempt += 1;
		reconnectTimer = window.setTimeout(() => {
			reconnectTimer = null;
			connect();
		}, delay);
	}

	function disconnect() {
		clearHeartbeat();
		clearReconnectTimer();
		if (socket) {
			socket.onclose = null;
			socket.close(1000, "client closed");
			socket = null;
		}
		connected = false;
	}

	function connect() {
		if (!shouldConnect() || (socket && socket.readyState !== WebSocket.CLOSED)) {
			return;
		}
		const url = getWsUrl();
		if (!url) return;

		clearReconnectTimer();
		try {
			socket = new WebSocket(url);
		} catch {
			scheduleReconnect();
			return;
		}

		socket.onopen = () => {
			reconnectAttempt = 0;
			connected = true;
			sendHeartbeat();
			heartbeatTimer = window.setInterval(sendHeartbeat, HEARTBEAT_MS);
			if (hasConnected) {
				schedulePull();
			}
			hasConnected = true;
		};

		socket.onmessage = (event) => {
			if (event.data === "pong" || typeof event.data !== "string") return;
			let payload: { type?: string } | null = null;
			try {
				payload = JSON.parse(event.data);
			} catch {
				return;
			}
			if (payload?.type === "error") {
				authRejected = true;
				connected = false;
				clearHeartbeat();
				return;
			}
			if (payload?.type !== "new_message") return;
			options?.onMessage?.(payload);
		};

		socket.onerror = () => {
			socket?.close();
		};

		socket.onclose = (event) => {
			clearHeartbeat();
			socket = null;
			connected = false;
			if (event.code === CLOSE_UNAUTHORIZED || authRejected) {
				authRejected = true;
				return;
			}
			scheduleReconnect();
		};
	}

	function sync() {
		if (shouldConnect()) {
			connect();
		} else {
			disconnect();
		}
	}

	function onStorageChange() {
		if (sessionToken === getToken()) return;
		sessionToken = getToken();
		authRejected = false;
		reconnectAttempt = 0;
		disconnect();
		sync();
	}

	function onVisibilityChange() {
		if (document.visibilityState !== "visible") return;
		if (!shouldConnect() || connected) return;
		connect();
	}

	function bindListeners() {
		window.addEventListener("storage", onStorageChange);
		document.addEventListener("visibilitychange", onVisibilityChange);
	}

	return {
		start(opts: WsClientOptions) {
			options = opts;
			hasConnected = false;
			authRejected = false;
			reconnectAttempt = 0;
			sessionToken = getToken();
			if (!listenersBound) {
				bindListeners();
				listenersBound = true;
			}
			sync();
		},
		stop() {
			options = null;
			clearPullTimer();
			disconnect();
		},
		sync,
		retryNow() {
			reconnectAttempt = 0;
			if (!shouldConnect() || connected) return;
			if (socket && socket.readyState !== WebSocket.CLOSED) return;
			clearReconnectTimer();
			connect();
		},
	};
}

export const inboxWs = createWsClient("inbox");
export const allEmailWs = createWsClient("all-email");
