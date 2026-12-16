import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useT } from "@/shared/lib/i18n";
import { cn } from "@/shared/lib/utils";
import type { MenuItem } from "@/shared/types/menu";

export interface SidebarSearchMenuListProps {
	result: ReadonlyArray<MenuItem>;
	focusedIndex: number;
	onHover: (index: number) => void;
	onClose: () => void;
}

export function SidebarSearchMenuList({
	result,
	focusedIndex,
	onHover,
	onClose,
}: SidebarSearchMenuListProps) {
	const t = useT();
	const navigate = useNavigate();
	const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);

	useEffect(() => {
		if (focusedIndex < 0) return;
		rowRefs.current[focusedIndex]?.scrollIntoView({ block: "nearest" });
	}, [focusedIndex]);

	const handleClick = (menu: MenuItem) => {
		onClose();
		navigate({ to: menu.url });
	};

	return (
		<div>
			<div className="mb-1 px-6 font-medium">Menus</div>

			{result.map((menu, index) => {
				const Icon = menu.icon;
				return (
					<button
						key={menu.key}
						type="button"
						ref={(el) => {
							rowRefs.current[index] = el;
						}}
						data-focused={focusedIndex === index}
						data-testid={`shared-sidebar-search-menu-item-${menu.key}`}
						onClick={() => handleClick(menu)}
						onMouseEnter={() => onHover(index)}
						className={cn(
							"flex w-full cursor-pointer items-center gap-4 px-6 py-3 text-left hover:bg-muted data-[focused=true]:bg-muted",
							index < result.length - 1 && "border-b border-border",
						)}
					>
						{Icon ? (
							<Icon className="size-5 shrink-0 text-muted-foreground" />
						) : null}
						<span className="flex flex-col gap-0.5">
							<span>{t(menu.titleKey)}</span>
							<span className="text-xs text-muted-foreground">{menu.url}</span>
						</span>
					</button>
				);
			})}
		</div>
	);
}
