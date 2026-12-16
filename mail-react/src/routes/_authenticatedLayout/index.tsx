import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticatedLayout/")({
	beforeLoad: () => {
		throw redirect({ to: "/inbox" });
	},
});
