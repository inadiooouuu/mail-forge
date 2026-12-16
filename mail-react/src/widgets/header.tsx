import { ViewAsUserSwitcher } from "@/features/view-as-user/view-as-user-switcher";
import { SidebarTrigger } from "@/shared/ui/sidebar";

export function Header() {
	return (
		<header className="sticky top-0 z-20 flex h-16 w-full shrink-0 items-center justify-between border-b bg-background transition-[width,height] ease-linear">
			<div className="flex min-w-0 flex-1 items-center gap-2 px-4">
				<SidebarTrigger />
				<ViewAsUserSwitcher />
			</div>
		</header>
	);
}
