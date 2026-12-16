import { useQuery } from "@tanstack/react-query";
import { Search, UserRoundCog, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { userList } from "@/entities/users";
import { useUserStore } from "@/shared/hooks/use-user";
import { useApplyViewAs, useViewAsStore } from "@/shared/hooks/use-view-as";
import { useHasPerm } from "@/shared/lib/perm";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Dialog } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";

export function ViewAsUserSwitcher() {
	const canViewAs = useHasPerm("user:query");
	const currentUser = useUserStore((s) => s.user);
	const viewAsUser = useViewAsStore((s) => s.viewAsUser);
	const applyViewAs = useApplyViewAs();

	const [open, setOpen] = useState(false);
	const [keyword, setKeyword] = useState("");
	const [focused, setFocused] = useState(-1);
	const inputRef = useRef<HTMLInputElement>(null);

	const { data, isLoading } = useQuery({
		queryKey: ["view-as-users"],
		enabled: canViewAs && open,
		queryFn: () => userList({ num: 1, size: 50 }),
	});

	const users = useMemo(() => {
		const list = data?.list ?? [];
		const q = keyword.trim().toLowerCase();
		if (!q) return list;
		return list.filter(
			(u) =>
				u.email?.toLowerCase().includes(q) || u.name?.toLowerCase().includes(q),
		);
	}, [data, keyword]);

	useEffect(() => {
		if (!canViewAs) return;
		const onKey = (e: KeyboardEvent) => {
			if (
				(e.ctrlKey || e.metaKey) &&
				e.shiftKey &&
				e.key.toLowerCase() === "k"
			) {
				e.preventDefault();
				setOpen((prev) => !prev);
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [canViewAs]);

	useEffect(() => {
		setFocused(users.length ? 0 : -1);
	}, [users]);

	useEffect(() => {
		if (open) inputRef.current?.focus();
	}, [open]);

	if (!canViewAs) return null;

	const apply = (next: (typeof users)[number] | null) => {
		void applyViewAs(next);
		setOpen(false);
		setKeyword("");
	};

	const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
		if (!users.length) return;
		if (e.key === "ArrowDown" || e.key === "Tab") {
			e.preventDefault();
			setFocused((prev) => (prev >= users.length - 1 ? 0 : prev + 1));
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			setFocused((prev) => (prev <= 0 ? users.length - 1 : prev - 1));
		} else if (e.key === "Enter") {
			e.preventDefault();
			apply(users[focused] ?? null);
		}
	};

	return (
		<>
			<button
				type="button"
				onClick={() => setOpen(true)}
				className={cn(
					"flex h-8 cursor-pointer items-center gap-2 rounded-full px-5 py-3 pl-1 text-sm transition-colors bg-neutral-200 hover:bg-neutral-300",
					viewAsUser &&
						"border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40",
				)}
				aria-label="View as user"
			>
				<div className="bg-white p-1 rounded-full">
					<UserRoundCog className="size-4 text-zinc-500" />
				</div>
				<span className="max-w-40 truncate">
					{viewAsUser ? `Viewing as ${viewAsUser.email}` : "View as user"}
				</span>
				{/*<span className="hidden rounded border border-zinc-200 px-1.5 py-0.5 text-[11px] text-zinc-500 sm:inline dark:border-zinc-700">
					Ctrl + Shift K
				</span>*/}
			</button>

			<Dialog
				open={open}
				onOpenChange={setOpen}
				title="View as user"
				description="Read another user's mailboxes and emails. Reset to return to your own account."
				className="max-w-lg"
			>
				<div className="relative">
					<Search className="absolute top-2.5 left-2.5 size-4 text-zinc-400" />
					<Input
						ref={inputRef}
						value={keyword}
						onChange={(e) => setKeyword(e.target.value)}
						onKeyDown={onKeyDown}
						placeholder="Search user by email or name..."
						className="pl-8"
					/>
				</div>

				{viewAsUser && (
					<div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm dark:border-amber-900 dark:bg-amber-950/40">
						<span className="truncate">
							Viewing as <strong>{viewAsUser.email}</strong>
						</span>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => apply(null)}
						>
							<X className="size-3.5" /> Reset
						</Button>
					</div>
				)}

				<div className="mt-3 max-h-72 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
					{isLoading && (
						<div className="px-3 py-6 text-center text-sm text-zinc-400">
							Loading users...
						</div>
					)}
					{!isLoading && users.length === 0 && (
						<div className="px-3 py-6 text-center text-sm text-zinc-400">
							No users found
						</div>
					)}
					{users.map((user, index) => {
						const isSelf = user.userId === currentUser?.userId;
						return (
							<button
								key={user.userId}
								type="button"
								onClick={() => apply(isSelf ? null : user)}
								onMouseEnter={() => setFocused(index)}
								className={cn(
									"flex w-full cursor-pointer items-center justify-between gap-3 border-b border-zinc-100 px-3 py-2 text-left text-sm last:border-b-0 dark:border-zinc-800",
									index === focused && "bg-zinc-100 dark:bg-zinc-800",
									user.userId === viewAsUser?.userId && "font-medium",
								)}
							>
								<span className="min-w-0">
									<span className="block truncate">{user.email}</span>
									{user.name && (
										<span className="block truncate text-xs text-zinc-400">
											{user.name}
										</span>
									)}
								</span>
								<Badge variant="neutral">
									{isSelf ? "You" : (user.role?.name ?? "-")}
								</Badge>
							</button>
						);
					})}
				</div>
			</Dialog>
		</>
	);
}
