import { createFileRoute } from "@tanstack/react-router";
import { EmailListView } from "@/features/emails/email-list-view";

export const Route = createFileRoute("/_authenticatedLayout/starred")({
	component: () => <EmailListView mailbox="starred" />,
});
