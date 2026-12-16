import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { allNavItems } from "@/shared/constants/nav-items";
import { useT } from "@/shared/lib/i18n";
import { cn } from "@/shared/lib/utils";
import { Dialog } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@/shared/ui/sidebar";
import { SidebarSearchMenuList } from "./sidebar-search-menu-list";

export function SidebarSearchMenu() {
	const t = useT();
	const navigate = useNavigate();
	const { state, isMobile } = useSidebar();
	const isExpanded = state === "expanded";

	const [open, setOpen] = useState(false);
	const [keyword, setKeyword] = useState("");
	const [focusedIndex, setFocusedIndex] = useState(-1);

	// Rebuilt each render: the authorized list depends on the store, not on props.
	const query = keyword.trim().toLowerCase();
	const results = query
		? allNavItems().filter(
				(item) =>
					t(item.titleKey).toLowerCase().includes(query) ||
					item.url.toLowerCase().includes(query),
			)
		: [];

	useEffect(() => {
		const onGlobalKeyDown = (e: KeyboardEvent) => {
			if (
				(e.ctrlKey || e.metaKey) &&
				!e.shiftKey &&
				e.key.toLowerCase() === "k"
			) {
				e.preventDefault();
				setOpen((prev) => !prev);
			}
		};
		window.addEventListener("keydown", onGlobalKeyDown);
		return () => window.removeEventListener("keydown", onGlobalKeyDown);
	}, []);

	useEffect(() => {
		if (open) setKeyword("");
	}, [open]);

	useEffect(() => {
		setFocusedIndex(results.length ? 0 : -1);
	}, [results.length]);

	const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
		if (!results.length) return;

		switch (e.key) {
			case "Tab":
			case "ArrowDown":
				e.preventDefault();
				setFocusedIndex((prev) => (prev >= results.length - 1 ? 0 : prev + 1));
				break;
			case "ArrowUp":
				e.preventDefault();
				setFocusedIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
				break;
			case "Enter": {
				e.preventDefault();
				const target = results[focusedIndex];
				if (target) {
					setOpen(false);
					navigate({ to: target.url });
				}
				break;
			}
			case "Escape":
				e.preventDefault();
				setOpen(false);
				break;
		}
	};

	return (
		<>
			<SidebarMenu>
				<SidebarMenuItem>
					<SidebarMenuButton
						tooltip={t("search")}
						className={cn(
							"cursor-pointer bg-muted/75",
							(isExpanded || isMobile) && "border-t border-b",
						)}
						onClick={() => setOpen(true)}
					>
						<Search className="size-4" />
						<span>{t("search")}...</span>
						<span className="ml-auto hidden rounded border bg-background px-1.5 py-0.5 text-[11px] font-medium sm:inline">
							Ctrl + K
						</span>
					</SidebarMenuButton>
				</SidebarMenuItem>
			</SidebarMenu>

			<Dialog
				open={open}
				onOpenChange={setOpen}
				title={`${t("search")}...`}
				className="max-w-lg"
			>
				<div className="relative">
					<Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
					<Input
						autoFocus
						value={keyword}
						onChange={(e) => setKeyword(e.target.value)}
						onKeyDown={handleKeyDown}
						placeholder={`${t("search")} pages...`}
						className="pl-8 font-medium"
					/>
				</div>

				<div className="mt-3 max-h-80 overflow-y-auto rounded-lg border">
					{!keyword.trim() && (
						<div className="px-3 py-8 text-center text-sm text-muted-foreground">
							Type to search pages
						</div>
					)}
					{keyword.trim() && !results.length && (
						<div className="px-3 py-8 text-center text-sm text-muted-foreground">
							No pages found
						</div>
					)}
					{!!results.length && (
						<SidebarSearchMenuList
							result={results}
							focusedIndex={focusedIndex}
							onHover={setFocusedIndex}
							onClose={() => setOpen(false)}
						/>
					)}
				</div>
			</Dialog>
		</>
	);
}
