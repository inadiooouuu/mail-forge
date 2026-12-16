import type { ReactNode } from "react";
import { BasePageLayout } from "@/widgets/base-page-layout";

export interface SettingsPageProps {
	title: string;
	subtitle?: string;
	children: ReactNode;
}

export function SettingsPage({ title, subtitle, children }: SettingsPageProps) {
	return (
		<BasePageLayout title={title} subtitle={subtitle} className="w-full">
			<div className="w-full max-w-4xl">
				<div className="divide-y divide-gray-200 rounded-lg bg-card p-4">
					{children}
				</div>
			</div>
		</BasePageLayout>
	);
}
