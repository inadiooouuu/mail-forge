import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useSessionStore } from "@/shared/hooks/use-session";

export const Route = createFileRoute("/_unauthenticatedLayout")({
	beforeLoad: () => {
		const { token } = useSessionStore.getState();
		if (token) {
			throw redirect({ to: "/inbox" });
		}
	},
	component: () => <Outlet />,
});
