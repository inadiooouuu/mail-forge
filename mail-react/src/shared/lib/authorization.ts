import { useUserStore } from "@/shared/hooks/use-user";

export type PermissionRule = "query" | "add" | "set" | "delete" | string;

type PermissionKeyMap = Readonly<Record<string, ReadonlyArray<string>>>;

/** Route path → permission keys that grant it. A path may accept more than one key. */
const PATH_PERMISSION_RULES = {
	"/sent": ["email:send"],
	"/drafts": ["email:send"],
	"/dashboard": ["analysis:query"],
	"/all-users": ["user:query"],
	"/all-mail": ["all-email:query"],
	"/role": ["role:query"],
	"/invite-code": ["reg-key:query"],
	"/system-settings": ["setting:query"],
} as const satisfies PermissionKeyMap;

/** Pages every signed-in user may open. */
const OPEN_PATHS: ReadonlySet<string> = new Set([
	"/inbox",
	"/starred",
	"/settings",
]);

const matchesPerm = (
	permKeys: ReadonlyArray<string>,
	required: ReadonlyArray<string>,
): boolean =>
	permKeys.includes("*") || required.some((key) => permKeys.includes(key));

export function checkPerm(
	permKeys: ReadonlyArray<string> | undefined,
	required: string | ReadonlyArray<string>,
): boolean {
	if (!permKeys?.length) return false;
	return matchesPerm(permKeys, Array.isArray(required) ? required : [required]);
}

// biome-ignore lint/complexity/noStaticOnlyClass: namespace for shared permission rules, mirrors the reference authorizer
abstract class PermissionGuard {
	protected static get permKeys(): ReadonlyArray<string> {
		return useUserStore.getState().user?.permKeys ?? [];
	}

	protected static hasRule(required: ReadonlyArray<string>): boolean {
		return matchesPerm(PermissionGuard.permKeys, required);
	}
}

export class PathAuthorizer extends PermissionGuard {
	static authorize(locationPath: string): boolean {
		const required = (PATH_PERMISSION_RULES as PermissionKeyMap)[locationPath];
		if (required) return PathAuthorizer.hasRule(required);
		if (OPEN_PATHS.has(locationPath)) return true;

		// Detail pages (`/inbox/messages`) inherit access from their list page.
		const lastSlash = locationPath.lastIndexOf("/");
		return lastSlash > 0
			? PathAuthorizer.authorize(locationPath.slice(0, lastSlash))
			: false;
	}

	/** Returns `data` when at least one path is allowed, otherwise `null`. */
	static filterMenuGroup<T>(
		menuPaths: ReadonlyArray<string>,
		data: T,
	): T | null {
		return menuPaths.some((path) => PathAuthorizer.authorize(path))
			? data
			: null;
	}
}

export class ModulePermissionChecker extends PermissionGuard {
	static check(module: string, rule: PermissionRule): boolean {
		return ModulePermissionChecker.hasRule([`${module}:${rule}`]);
	}
}

/**
 * Route-guard helper. Returns true while the bootstrap user is still loading, so a
 * hard reload of a guarded page is not bounced before permissions arrive.
 */
export function canOpenPath(pathname: string): boolean {
	if (!useUserStore.getState().user) return true;
	return PathAuthorizer.authorize(pathname);
}
