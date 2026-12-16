import type { ReactNode } from "react";
import { useUserStore } from "@/shared/hooks/use-user";
import { checkPerm, ModulePermissionChecker } from "@/shared/lib/authorization";

export { checkPerm } from "@/shared/lib/authorization";

/** Re-renders when the acting user's permission keys change (login, view-as, role edit). */
export function useHasPerm(required: string | ReadonlyArray<string>): boolean {
	const permKeys = useUserStore((s) => s.user?.permKeys);
	return checkPerm(permKeys, required);
}

export interface AuthPermissionCheckProps {
	module: string;
	rule: string;
	children: ReactNode;
}

/** Renders `children` only when the acting user holds `<module>:<rule>`. */
export function AuthPermissionCheck({
	module,
	rule,
	children,
}: AuthPermissionCheckProps) {
	return ModulePermissionChecker.check(module, rule) ? children : null;
}
