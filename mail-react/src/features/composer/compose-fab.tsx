import { PenSquare } from "lucide-react";
import { useUiStore } from "@/shared/hooks/use-ui";
import { useT } from "@/shared/lib/i18n";
import { AuthPermissionCheck } from "@/shared/lib/perm";
import { Button } from "@/shared/ui/button";

/** Always-reachable compose trigger, pinned bottom-right (Gmail-style FAB). */
export function ComposeFab() {
	const t = useT();
	const openComposer = useUiStore((s) => s.openComposer);
	const composerOpen = useUiStore((s) => s.composerOpen);
	if (composerOpen) return null;
	return (
		<AuthPermissionCheck module="email" rule="send">
			<Button
				onClick={() => openComposer(null)}
				aria-label={t("compose")}
				className="fixed bottom-6 right-6 z-40 h-14 w-14 rounded-full shadow-lg"
			>
				<PenSquare className="h-5 w-5" />
			</Button>
		</AuthPermissionCheck>
	);
}
