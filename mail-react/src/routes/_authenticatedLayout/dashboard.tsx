import { useQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import dayjs from "dayjs";
import { BarChart3, Inbox, Mail, RefreshCw, Send, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { analysisEcharts } from "@/entities/analysis";
import { canOpenPath } from "@/shared/lib/authorization";
import { useT } from "@/shared/lib/i18n";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/shared/ui/card";
import { KpiCard } from "@/shared/ui/kpi-card";
import { TabsList } from "@/shared/ui/tabs";
import { BasePageLayout } from "@/widgets/base-page-layout";

export const Route = createFileRoute("/_authenticatedLayout/dashboard")({
	beforeLoad: ({ location }) => {
		if (!canOpenPath(location.pathname)) {
			throw redirect({ to: "/inbox" });
		}
	},
	component: DashboardPage,
});

type DashboardTab = "overview" | "activity";

interface DailyPoint {
	day: string;
	label: string;
	received: number;
	sent: number;
	users: number;
}

function DashboardPage() {
	const t = useT();
	const [tab, setTab] = useState<DashboardTab>("overview");
	const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
	const timeZone = -new Date().getTimezoneOffset() / 60;

	const { data, isLoading, isFetching, refetch } = useQuery({
		queryKey: ["analysis", timeZone],
		queryFn: () => analysisEcharts(timeZone),
	});

	const dailySeries = useMemo<DailyPoint[]>(() => {
		const days: DailyPoint[] = [];
		const receiveMap = new Map<string, number>();
		const sendMap = new Map<string, number>();
		const userMap = new Map<string, number>();

		for (const row of data?.emailDayCount ?? []) {
			if (row.type === 0) receiveMap.set(row.day, row.total);
			if (row.type === 1) sendMap.set(row.day, row.total);
		}
		for (const row of data?.userDayCount ?? []) {
			userMap.set(row.day, row.total);
		}

		for (let i = 14; i >= 0; i--) {
			const d = dayjs().subtract(i, "day");
			const key = d.format("YYYY-MM-DD");
			days.push({
				day: key,
				label: d.format("MMM D"),
				received: receiveMap.get(key) ?? 0,
				sent: sendMap.get(key) ?? 0,
				users: userMap.get(key) ?? 0,
			});
		}
		return days;
	}, [data]);

	const maxEmailVal = useMemo(() => {
		let max = 1;
		for (const p of dailySeries) {
			if (p.received > max) max = p.received;
			if (p.sent > max) max = p.sent;
		}
		return max;
	}, [dailySeries]);

	const maxUserVal = useMemo(() => {
		let max = 1;
		for (const p of dailySeries) {
			if (p.users > max) max = p.users;
		}
		return max;
	}, [dailySeries]);

	const counts = data?.numberCount;
	const activeRatio =
		counts && counts.userTotal > 0
			? Math.round((counts.normalUserTotal / counts.userTotal) * 100)
			: 100;

	return (
		<BasePageLayout
			title={t("analytics")}
			subtitle="Email traffic, mailbox capacity, and user growth overview."
			className="space-y-6"
		>
			<div className="flex items-center justify-end gap-2">
				<Badge className="h-8 px-3 text-xs font-normal">Last 15 days</Badge>
				<Button
					variant="outline"
					size="sm"
					onClick={() => refetch()}
					disabled={isFetching}
				>
					<RefreshCw
						className={cn("h-3.5 w-3.5", isFetching && "animate-spin")}
					/>
					Refresh
				</Button>
			</div>

			<TabsList
				value={tab}
				onChange={setTab}
				options={[
					{ value: "overview", label: "Overview" },
					{ value: "activity", label: "Activity" },
				]}
			/>

			{isLoading ? (
				<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
					{["a", "b", "c", "d"].map((k) => (
						<KpiCard key={k} title="" icon={Inbox} value="" isLoading />
					))}
				</div>
			) : tab === "overview" ? (
				<div className="space-y-4">
					{/* 4 KPI Summary Cards */}
					<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
						<KpiCard
							title="Total Received"
							icon={Inbox}
							value={(counts?.receiveTotal ?? 0).toLocaleString()}
						>
							<p className="text-xs text-muted-foreground">
								{(counts?.delEmailTotal ?? 0).toLocaleString()} deleted emails
							</p>
						</KpiCard>

						<KpiCard
							title="Total Sent"
							icon={Send}
							value={(counts?.sendTotal ?? 0).toLocaleString()}
						>
							<p className="text-xs text-muted-foreground">
								+{(counts?.daySendTotal ?? 0).toLocaleString()} sent today
							</p>
						</KpiCard>

						<KpiCard
							title="Total Mailboxes"
							icon={Mail}
							value={(counts?.accountTotal ?? 0).toLocaleString()}
						>
							<p className="text-xs text-muted-foreground">
								Active email addresses
							</p>
						</KpiCard>

						<KpiCard
							title="Total Users"
							icon={Users}
							value={(counts?.userTotal ?? 0).toLocaleString()}
						>
							<p className="text-xs text-muted-foreground">
								{counts?.normalUserTotal ?? 0} active ·{" "}
								{counts?.banUserTotal ?? 0} banned
							</p>
						</KpiCard>
					</div>

					{/* Main 2-Column Content Grid */}
					<div className="grid gap-4 lg:grid-cols-7">
						{/* Overview Bar Chart */}
						<div className="flex flex-col gap-4 rounded-md border bg-card p-5 lg:col-span-4">
							<div className="flex items-start justify-between gap-4">
								<div className="flex items-center gap-2">
									<span className="flex size-7 items-center justify-center rounded-full bg-muted">
										<BarChart3 className="size-4 text-muted-foreground" />
									</span>
									<div>
										<div className="text-lg font-medium">Overview</div>
										<div className="text-sm text-muted-foreground">
											Received vs Sent emails over the last 15 days
										</div>
									</div>
								</div>
								<div className="flex items-center gap-3 text-xs text-muted-foreground">
									<span className="flex items-center gap-1.5">
										<span className="h-2.5 w-2.5 rounded-xs bg-blue-primary" />
										Received
									</span>
									<span className="flex items-center gap-1.5">
										<span className="h-2.5 w-2.5 rounded-xs bg-muted" />
										Sent
									</span>
								</div>
							</div>
							<section
								aria-label="Email traffic chart"
								className="relative h-64 w-full pt-2"
								onMouseLeave={() => setHoveredIdx(null)}
								onMouseMove={(e) => {
									const rect = e.currentTarget.getBoundingClientRect();
									const relX = (e.clientX - rect.left) / rect.width;
									const idx = Math.min(
										dailySeries.length - 1,
										Math.max(0, Math.floor(relX * dailySeries.length)),
									);
									setHoveredIdx(idx);
								}}
							>
								<svg
									viewBox="0 0 600 220"
									className="h-full w-full overflow-visible"
									role="img"
									aria-label="15 day email traffic chart"
								>
									{[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
										const y = 185 - ratio * 165;
										const val = Math.round(maxEmailVal * ratio);
										return (
											<g key={ratio}>
												<line
													x1={32}
													x2={592}
													y1={y}
													y2={y}
													className="stroke-border"
													strokeWidth={1}
												/>
												<text
													x={26}
													y={y + 3}
													textAnchor="end"
													className="fill-muted-foreground text-[10px]"
												>
													{val}
												</text>
											</g>
										);
									})}

									{dailySeries.map((point, i) => {
										const slotW = 560 / dailySeries.length;
										const x = 34 + i * slotW;
										const barW = Math.max(6, slotW * 0.34);
										const recH = (point.received / maxEmailVal) * 165;
										const sentH = (point.sent / maxEmailVal) * 165;
										return (
											<g key={point.day}>
												<rect
													x={x + slotW * 0.14}
													y={185 - recH}
													width={barW}
													height={Math.max(2, recH)}
													rx={2}
													className="fill-blue-primary transition-opacity hover:opacity-80"
												/>
												<rect
													x={x + slotW * 0.14 + barW + 2}
													y={185 - sentH}
													width={barW}
													height={Math.max(2, sentH)}
													rx={2}
													className="fill-muted transition-opacity hover:opacity-80"
												/>
												{i % 2 === 0 && (
													<text
														x={x + slotW / 2}
														y={204}
														textAnchor="middle"
														className="fill-muted-foreground text-[10px]"
													>
														{point.label}
													</text>
												)}
											</g>
										);
									})}
								</svg>

								{hoveredIdx !== null && dailySeries[hoveredIdx] && (
									<div className="pointer-events-none absolute right-2 top-0 rounded-lg border bg-popover px-3 py-1.5 text-xs text-popover-foreground shadow-md">
										<div className="font-medium">
											{dailySeries[hoveredIdx].day}
										</div>
										<div className="text-muted-foreground">
											Received: {dailySeries[hoveredIdx].received} · Sent:{" "}
											{dailySeries[hoveredIdx].sent}
										</div>
									</div>
								)}
							</section>
						</div>

						{/* User Growth & Daily Summary */}
						<Card className="lg:col-span-3 flex flex-col justify-between">
							<CardHeader>
								<CardTitle className="text-base">User Growth</CardTitle>
								<CardDescription>
									New registrations over the last 15 days
								</CardDescription>
							</CardHeader>
							<CardContent className="space-y-4">
								<div className="space-y-2.5">
									{dailySeries.slice(-6).map((p) => (
										<div
											key={p.day}
											className="flex items-center gap-3 text-xs"
										>
											<span className="w-14 shrink-0 text-zinc-500 tabular-nums">
												{p.label}
											</span>
											<div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
												<div
													className="h-full rounded-full bg-zinc-900 dark:bg-zinc-100"
													style={{
														width: `${Math.max(4, Math.round((p.users / maxUserVal) * 100))}%`,
													}}
												/>
											</div>
											<span className="w-10 text-right font-medium tabular-nums">
												+{p.users}
											</span>
										</div>
									))}
								</div>

								<div className="grid grid-cols-2 gap-3 border-t border-zinc-100 dark:border-zinc-800 pt-4">
									<div className="rounded-lg bg-zinc-50 dark:bg-zinc-900 p-3">
										<div className="text-[11px] text-zinc-500">Sent Today</div>
										<div className="mt-0.5 text-lg font-semibold tabular-nums">
											{counts?.daySendTotal ?? 0}
										</div>
									</div>
									<div className="rounded-lg bg-zinc-50 dark:bg-zinc-900 p-3">
										<div className="text-[11px] text-zinc-500">
											Active User Rate
										</div>
										<div className="mt-0.5 text-lg font-semibold tabular-nums">
											{activeRatio}%
										</div>
									</div>
								</div>
							</CardContent>
						</Card>
					</div>
				</div>
			) : (
				<Card>
					<CardHeader>
						<CardTitle className="text-base">
							Daily Activity Breakdown
						</CardTitle>
						<CardDescription>
							15-day log of received emails, sent emails, and new users.
						</CardDescription>
					</CardHeader>
					<CardContent>
						<div className="overflow-x-auto">
							<table className="w-full text-sm">
								<thead>
									<tr className="border-b border-zinc-200 dark:border-zinc-800 text-left text-xs text-zinc-500">
										<th className="pb-2 font-medium">Date</th>
										<th className="pb-2 font-medium text-right">Received</th>
										<th className="pb-2 font-medium text-right">Sent</th>
										<th className="pb-2 font-medium text-right">New Users</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
									{[...dailySeries].reverse().map((row) => (
										<tr key={row.day}>
											<td className="py-2 font-medium tabular-nums">
												{row.day}
											</td>
											<td className="py-2 text-right tabular-nums">
												{row.received}
											</td>
											<td className="py-2 text-right tabular-nums">
												{row.sent}
											</td>
											<td className="py-2 text-right tabular-nums">
												+{row.users}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</CardContent>
				</Card>
			)}
		</BasePageLayout>
	);
}
