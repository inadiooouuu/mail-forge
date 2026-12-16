import { createFileRoute, redirect } from "@tanstack/react-router";
import { EmailListView } from "@/features/emails/email-list-view";
import { canOpenPath } from "@/shared/lib/authorization";

export const Route = createFileRoute("/_authenticatedLayout/sent")({
	beforeLoad: ({ location }) => {
		if (!canOpenPath(location.pathname)) {
			throw redirect({ to: "/inbox" });
		}
	},
	component: () => <EmailListView mailbox="sent" />,
});
