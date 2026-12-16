import { ArrowUp, ArrowUpDown } from "lucide-react";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/skeleton";

export enum ColumnSize {
	XS = "50px",
	SM = "160px",
	MD = "212px",
	LG = "260px",
	XL = "320px",
}

export enum ColumnFixed {
	Left = "left",
	Right = "right",
}

export enum SortDirection {
	Ascending = "asc",
	Descending = "desc",
	None = "none",
}

export type ColumnFixedValue = `${ColumnFixed}`;
export type SortDirectionValue = `${SortDirection}`;

export interface TableColumn<T> {
	header: string;
	accessor: string;
	width?: string | number;
	minWidth?: string | number;
	maxWidth?: string | number;
	fixed?: ColumnFixedValue;
	hidden?: boolean;
	sortable?: boolean;
	sortDir?: SortDirectionValue;
	onSort?: (accessor: string, direction: SortDirectionValue) => void;
	render?: (value: unknown, row: T, index: number) => ReactNode;
	className?: string;
	headerClassName?: string;
}

export interface TableRowSelection<T> {
	selectedRowKeys: Array<string | number>;
	onChange?: (
		selectedRowKeys: Array<string | number>,
		selectedRows: Array<T>,
	) => void;
}

export interface TableProps<T> extends ComponentProps<"table"> {
	columns?: Array<TableColumn<T>>;
	data: Array<T>;
	loading?: boolean;
	emptyMessage?: string;
	maxHeight?: string;
	rowSelection?: TableRowSelection<T>;
	rowKey?: string | ((record: T, index: number) => string | number);
	containerClassName?: string;
	headerClassName?: string;
	rowClassName?: string;
	cellClassName?: string;
	onRowClick?: (record: T, index: number) => void;
}

const SKELETON_ROWS = ["s1", "s2", "s3", "s4", "s5", "s6"];

const toPx = (value?: string | number) =>
	value === undefined
		? undefined
		: typeof value === "number"
			? `${value}px`
			: value;

const widthPx = (value?: string | number) =>
	typeof value === "number"
		? value
		: typeof value === "string" && value.endsWith("px")
			? Number.parseFloat(value)
			: 0;

export function Table<T>({
	className,
	columns = [],
	data = [],
	loading = false,
	emptyMessage = "No data available.",
	maxHeight = "58vh",
	rowSelection,
	rowKey = "id",
	containerClassName,
	headerClassName,
	rowClassName,
	cellClassName,
	onRowClick,
	...props
}: TableProps<T>) {
	const visibleColumns = columns.filter((c) => !c.hidden);
	const totalColumnCount = visibleColumns.length + (rowSelection ? 1 : 0);

	const getRowKey = (row: T, index: number): string | number => {
		if (typeof rowKey === "function") return rowKey(row, index);
		return (
			((row as Record<string, unknown>)[rowKey] as string | number) ?? index
		);
	};

	const selectedRowKeys = rowSelection?.selectedRowKeys ?? [];
	const selectableKeys = data.map((row, i) => getRowKey(row, i));
	const isAllSelected =
		selectableKeys.length > 0 &&
		selectableKeys.every((k) => selectedRowKeys.includes(k));
	const isSomeSelected = selectedRowKeys.length > 0 && !isAllSelected;

	const toggleRow = (key: string | number) => {
		const next = selectedRowKeys.includes(key)
			? selectedRowKeys.filter((k) => k !== key)
			: [...selectedRowKeys, key];
		rowSelection?.onChange?.(
			next,
			data.filter((r, i) => next.includes(getRowKey(r, i))),
		);
	};

	const toggleAll = () => {
		const next = isAllSelected ? [] : selectableKeys;
		rowSelection?.onChange?.(
			next,
			data.filter((r, i) => next.includes(getRowKey(r, i))),
		);
	};

	const selectionWidth = rowSelection ? 48 : 0;
	const fixedOffsets = visibleColumns.map((column, index) => {
		if (column.fixed === ColumnFixed.Left) {
			const left = visibleColumns
				.slice(0, index)
				.filter((c) => c.fixed === ColumnFixed.Left)
				.reduce((sum, c) => sum + widthPx(c.width ?? ColumnSize.MD), 0);
			return { left: left + selectionWidth };
		}
		if (column.fixed === ColumnFixed.Right) {
			const right = visibleColumns
				.slice(index + 1)
				.filter((c) => c.fixed === ColumnFixed.Right)
				.reduce((sum, c) => sum + widthPx(c.width ?? ColumnSize.MD), 0);
			return { right };
		}
		return null;
	});

	return (
		<div
			data-slot="table-container"
			className={cn(
				"relative w-full min-w-0 overflow-hidden rounded-lg",
				containerClassName,
			)}
		>
			<div
				className="overflow-auto rounded-lg snap-y snap-mandatory scroll-pt-11 border shadow-sm"
				style={{ maxHeight, scrollbarGutter: "auto" }}
			>
				<TableBase
					className={cn(
						"table-auto border-separate border-spacing-0 bg-white dark:bg-background",
						className,
					)}
					{...props}
				>
					{visibleColumns.length > 0 && (
						<TableHeader>
							<TableRow className={cn("border-b", rowClassName)}>
								{rowSelection && (
									<TableHead className={cn("w-12 border-b", headerClassName)}>
										<input
											type="checkbox"
											checked={isAllSelected}
											ref={(el) => {
												if (el) el.indeterminate = isSomeSelected;
											}}
											onChange={toggleAll}
											aria-label="Select all rows"
											className="size-3.5 accent-neutral-900 dark:accent-neutral-100"
										/>
									</TableHead>
								)}
								{visibleColumns.map((column, index) => {
									const sortDirection = column.sortDir;
									const offset = fixedOffsets[index];
									return (
										<TableHead
											key={column.accessor}
											className={cn(
												column.fixed && "sticky z-10",
												column.fixed === ColumnFixed.Right && "border-l",
												column.maxWidth && "overflow-hidden text-ellipsis",
												headerClassName,
												column.headerClassName,
											)}
											style={
												column.fixed || column.width
													? {
															...offset,
															width: toPx(column.width),
															minWidth: toPx(column.minWidth ?? column.width),
															maxWidth: toPx(column.maxWidth),
														}
													: undefined
											}
										>
											<div className="flex items-center justify-between gap-2">
												<span>{column.header}</span>
												{column.sortable && column.onSort && (
													<button
														type="button"
														onClick={() =>
															column.onSort?.(
																column.accessor,
																sortDirection === SortDirection.Ascending
																	? SortDirection.Descending
																	: sortDirection === SortDirection.Descending
																		? SortDirection.None
																		: SortDirection.Ascending,
															)
														}
														aria-label={`Sort by ${column.header}`}
														className="inline-flex cursor-pointer items-center justify-center rounded-full bg-neutral-200 p-1 text-neutral-700 transition-colors hover:opacity-80 dark:bg-background dark:text-foreground"
													>
														{sortDirection === SortDirection.Ascending ? (
															<ArrowUp className="size-4" />
														) : sortDirection === SortDirection.Descending ? (
															<ArrowUp className="size-4 rotate-180" />
														) : (
															<ArrowUpDown className="size-4" />
														)}
													</button>
												)}
											</div>
										</TableHead>
									);
								})}
							</TableRow>
						</TableHeader>
					)}

					{loading ? (
						<TableBody>
							{SKELETON_ROWS.map((rowId) => (
								<TableRow key={rowId} className={rowClassName}>
									{(rowSelection
										? ["select", ...visibleColumns.map((c) => c.accessor)]
										: visibleColumns.map((c) => c.accessor)
									).map((cellKey) => (
										<TableCell
											key={cellKey}
											className={cn("border-b", cellClassName)}
										>
											<Skeleton className="h-10 w-full" />
										</TableCell>
									))}
								</TableRow>
							))}
						</TableBody>
					) : data.length === 0 ? (
						<TableBody>
							<TableRow className={rowClassName}>
								<TableCell
									colSpan={totalColumnCount}
									className="border-b text-center text-neutral-400"
								>
									<div className="flex h-10 items-center justify-center">
										{emptyMessage}
									</div>
								</TableCell>
							</TableRow>
						</TableBody>
					) : (
						<TableBody>
							{data.map((row, rowIndex) => {
								const key = getRowKey(row, rowIndex);
								const selected = selectedRowKeys.includes(key);
								const zebra =
									rowIndex % 2 === 0
										? "bg-neutral-50 dark:bg-card"
										: "bg-white dark:bg-background";
								return (
									<TableRow
										key={key}
										data-state={selected ? "selected" : undefined}
										onClick={
											onRowClick ? () => onRowClick(row, rowIndex) : undefined
										}
										className={cn(
											"snap-start",
											zebra,
											onRowClick && "cursor-pointer",
											rowClassName,
										)}
									>
										{rowSelection && (
											<TableCell
												className={cn(
													"w-12",
													zebra,
													"border-b transition-colors duration-75 group-hover:bg-neutral-50 dark:group-hover:bg-neutral-800",
													cellClassName,
												)}
											>
												<input
													type="checkbox"
													checked={selected}
													onChange={() => toggleRow(key)}
													onClick={(e) => e.stopPropagation()}
													aria-label={`Select row ${rowIndex + 1}`}
													className="size-3.5 accent-neutral-900 dark:accent-neutral-100"
												/>
											</TableCell>
										)}
										{visibleColumns.map((column, colIndex) => {
											const value = (row as Record<string, unknown>)[
												column.accessor
											];
											const offset = fixedOffsets[colIndex];
											return (
												<TableCell
													key={`${key}-${column.accessor}`}
													className={cn(
														zebra,
														column.fixed && "sticky z-9",
														column.fixed === ColumnFixed.Right && "border-l",
														column.maxWidth &&
															"max-w-(--col-max-w) overflow-hidden text-ellipsis whitespace-nowrap",
														column.maxWidth &&
															!column.fixed &&
															"transition-[max-width] duration-300 ease-in-out hover:max-w-none",
														column.className,
														cellClassName,
													)}
													style={
														column.width || column.fixed || column.maxWidth
															? ({
																	...offset,
																	width: toPx(column.width),
																	minWidth: toPx(
																		column.minWidth ?? column.width,
																	),
																	"--col-max-w": toPx(column.maxWidth),
																} as unknown as CSSProperties)
															: undefined
													}
												>
													{column.render
														? column.render(value, row, rowIndex)
														: (value as ReactNode)}
												</TableCell>
											);
										})}
									</TableRow>
								);
							})}
						</TableBody>
					)}
				</TableBase>
			</div>
		</div>
	);
}

function TableBase({ className, ...props }: ComponentProps<"table">) {
	return (
		<table
			data-slot="table"
			className={cn("w-full caption-bottom text-sm", className)}
			{...props}
		/>
	);
}

function TableHeader({ className, ...props }: ComponentProps<"thead">) {
	return (
		<thead
			data-slot="table-header"
			className={cn("[&_tr]:border-b", className)}
			{...props}
		/>
	);
}

function TableBody({ className, ...props }: ComponentProps<"tbody">) {
	return (
		<tbody
			data-slot="table-body"
			className={cn("[&_tr:last-child]:border-0", className)}
			{...props}
		/>
	);
}

function TableRow({ className, ...props }: ComponentProps<"tr">) {
	return (
		<tr
			data-slot="table-row"
			className={cn(
				"group transition-colors data-[state=selected]:bg-muted",
				"border-b last:border-0",
				"hover:bg-neutral-50/80 dark:hover:bg-neutral-800/50",
				className,
			)}
			{...props}
		/>
	);
}

function TableHead({ className, ...props }: ComponentProps<"th">) {
	return (
		<th
			data-slot="table-head"
			className={cn(
				"sticky top-0 z-2 h-11 whitespace-nowrap border-r border-b bg-neutral-100 px-3 text-left align-middle text-sm font-medium tracking-wide text-neutral-700 capitalize last:border-r-0 dark:border-border dark:bg-neutral-900 dark:text-foreground",
				className,
			)}
			{...props}
		/>
	);
}

function TableCell({ className, ...props }: ComponentProps<"td">) {
	return (
		<td
			data-slot="table-cell"
			className={cn(
				"border-r border-b px-3 py-3 align-middle text-sm text-neutral-700 last:border-r-0 group-last:border-b-0 dark:border-border dark:text-neutral-100",
				"transition-colors duration-500 group-hover:bg-accent",
				className,
			)}
			{...props}
		/>
	);
}

export { TableBase, TableHeader, TableBody, TableRow, TableHead, TableCell };

// ponytail: header-level filter/search popovers and row-transition animation skipped — add when a page needs per-column filtering.
