import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check, ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { accountAdd, accountList } from "@/entities/accounts";
import { useAccountStore } from "@/shared/hooks/use-account";
import { useSettingStore } from "@/shared/hooks/use-setting";
import { useUserStore } from "@/shared/hooks/use-user";
import { useT } from "@/shared/lib/i18n";
import { useHasPerm } from "@/shared/lib/perm";
import { cn, formatInitials } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { useSidebar } from "@/shared/ui/sidebar";

/** Sending identity: shows the active mailbox and switches between the user's accounts. */
export function SidebarAccountSwitcher() {
	const t = useT();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { isMobile, setOpenMobile } = useSidebar();

	const user = useUserStore((s) => s.user);
	const domainList = useSettingStore((s) => s.domainList);
	const currentAccountId = useAccountStore((s) => s.currentAccountId);
	const currentAccount = useAccountStore((s) => s.currentAccount);
	const setCurrentAccount = useAccountStore((s) => s.setCurrentAccount);

	const canQuery = useHasPerm("account:query");
	const canAdd = useHasPerm("account:add");

	const [open, setOpen] = useState(false);
	const [showAdd, setShowAdd] = useState(false);
	const [prefix, setPrefix] = useState("");
	const [suffix, setSuffix] = useState(domainList[0] ?? "");
	const [adding, setAdding] = useState(false);

	const { data: accounts = [] } = useQuery({
		queryKey: ["accounts"],
		enabled: canQuery,
		queryFn: () => accountList(0, 50, null),
	});

	const label =
		currentAccount?.name ||
		currentAccount?.email?.split("@")[0] ||
		user?.name ||
		"Workspace";

	const select = (account: (typeof accounts)[number]) => {
		setCurrentAccount(account);
		setOpen(false);
		if (isMobile) setOpenMobile(false);
		navigate({ to: "/inbox" });
	};

	const handleAdd = async (e: React.FormEvent) => {
		e.preventDefault();
		const domain = suffix || domainList[0] || "";
		if (!prefix.trim() || !domain) return;
		setAdding(true);
		try {
			await accountAdd(`${prefix.trim()}${domain}`);
			setPrefix("");
			setShowAdd(false);
			queryClient.invalidateQueries({ queryKey: ["accounts"] });
			toast.success("Account added");
		} finally {
			setAdding(false);
		}
	};

	return (
		<div className="relative px-3 pt-4">
			<button
				type="button"
				onClick={() => canQuery && setOpen((v) => !v)}
				className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg bg-[#ECEEF2] px-2.5 py-2 text-left transition-colors hover:bg-zinc-200/80 dark:bg-zinc-800 dark:hover:bg-zinc-700/70"
			>
				<span className="flex min-w-0 items-center gap-2">
					<span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-violet-600 text-xs font-semibold text-white">
						{formatInitials(label)}
					</span>
					<span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
						{label}
					</span>
				</span>
				{canQuery ? (
					<ChevronDown
						className={cn(
							"h-4 w-4 shrink-0 text-zinc-500 transition-transform",
							open && "rotate-180",
						)}
					/>
				) : null}
			</button>

			{open && (
				<div className="absolute top-11 right-3 left-3 z-50 max-h-80 origin-top overflow-y-auto rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
					{canAdd && (
						<div className="flex items-center justify-between px-1.5 pb-1">
							<span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
								{t("accountCount")}
							</span>
							<button
								type="button"
								onClick={() => setShowAdd((v) => !v)}
								className="cursor-pointer rounded p-0.5 text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-700"
								aria-label={t("addAccount")}
							>
								<Plus className="h-3.5 w-3.5" />
							</button>
						</div>
					)}

					{showAdd && (
						<form
							onSubmit={handleAdd}
							className="mb-1.5 space-y-1.5 rounded-lg border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-950"
						>
							<div className="flex gap-1">
								<Input
									value={prefix}
									onChange={(e) => setPrefix(e.target.value)}
									placeholder="name"
									className="h-7 text-xs"
								/>
								<select
									value={suffix || domainList[0] || ""}
									onChange={(e) => setSuffix(e.target.value)}
									className="h-7 rounded-md border border-zinc-200 bg-white px-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-900"
								>
									{domainList.map((d) => (
										<option key={d} value={d}>
											{d}
										</option>
									))}
								</select>
							</div>
							<div className="flex justify-end gap-1">
								<Button
									type="button"
									variant="ghost"
									size="sm"
									className="h-6 px-2 text-xs"
									onClick={() => setShowAdd(false)}
								>
									{t("cancel")}
								</Button>
								<Button
									type="submit"
									size="sm"
									className="h-6 px-2 text-xs"
									disabled={adding}
								>
									{t("save")}
								</Button>
							</div>
						</form>
					)}

					{accounts.map((account) => (
						<button
							key={account.accountId}
							type="button"
							onClick={() => select(account)}
							className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800"
						>
							<span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
								{account.email}
							</span>
							{account.accountId === currentAccountId && (
								<Check className="h-3.5 w-3.5 shrink-0 text-zinc-900 dark:text-zinc-100" />
							)}
						</button>
					))}
				</div>
			)}
		</div>
	);
}
