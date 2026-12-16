import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { useSettingStore } from "@/shared/hooks/use-setting";

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

export function cvtR2Url(key?: string | null): string {
	if (!key) return "";
	if (/^https?:\/\//i.test(key) || key.startsWith("/")) return key;
	const r2Domain = useSettingStore.getState().settings.r2Domain || "";
	if (!r2Domain) return key;
	const base = r2Domain.replace(/\/+$/, "");
	const path = key.replace(/^\/+/, "");
	return `${base}/${path}`;
}

export function formatInitials(text?: string | null): string {
	if (!text) return "?";
	return text.trim().charAt(0).toUpperCase() || "?";
}

/**
 * `email.recipient` is stored as `[{ address, name }]` by the worker; older rows may
 * hold a plain address. Display either as a comma separated list of addresses.
 */
export function recipientLabel(value?: string | null): string {
	if (!value) return "";
	try {
		const parsed: unknown = JSON.parse(value);
		if (Array.isArray(parsed)) {
			return parsed
				.map((entry) =>
					typeof entry === "string"
						? entry
						: typeof (entry as { address?: unknown })?.address === "string"
							? (entry as { address: string }).address
							: "",
				)
				.filter(Boolean)
				.join(", ");
		}
	} catch {
		// Not JSON: already a display string.
	}
	return value;
}
