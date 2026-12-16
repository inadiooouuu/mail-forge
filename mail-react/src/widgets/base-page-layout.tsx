import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/utils";

export interface BasePageLayoutProps
	extends Omit<ComponentProps<"section">, "title" | "subtitle"> {
	title?: string | React.ReactNode;
	subtitle?: string | React.ReactNode;
	backgrounded?: boolean;
}

export function BasePageLayout({
	children,
	className,
	title,
	subtitle,
	backgrounded = true,
	...rest
}: BasePageLayoutProps) {
	const hasHeader = title || subtitle;

	return (
		<>
			{hasHeader && (
				<div className="flex flex-col space-y-2">
					{title &&
						(typeof title === "string" ? (
							<h1 className="text-2xl font-medium">{title}</h1>
						) : (
							title
						))}
					{subtitle &&
						(typeof subtitle === "string" ? (
							<p className="text-md text-muted-foreground">{subtitle}</p>
						) : (
							subtitle
						))}
				</div>
			)}

			<section
				className={cn(
					className,
					backgrounded ? "rounded-md bg-card p-5" : "py-5",
					backgrounded && hasHeader && "mt-5",
				)}
				{...rest}
			>
				{children}
			</section>
		</>
	);
}
