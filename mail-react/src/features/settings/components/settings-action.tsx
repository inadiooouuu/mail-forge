import { Button } from "@/shared/ui/button";

export interface SettingsActionProps {
	disabled?: boolean;
	onSave?: () => void | Promise<void>;
	onDiscard?: () => void;
	isDirty?: boolean;
	isLoading?: boolean;
	saveLabel?: string;
	discardLabel?: string;
}

export function SettingsAction({
	onSave,
	onDiscard,
	disabled = false,
	isDirty = false,
	isLoading = false,
	saveLabel = "Save changes",
	discardLabel = "Discard changes",
}: SettingsActionProps) {
	if ((!onSave && !onDiscard) || disabled) return null;

	return (
		<div className="flex items-center gap-2 pt-4">
			{onDiscard && (
				<Button
					variant="ghost"
					size="sm"
					onClick={onDiscard}
					disabled={!isDirty || isLoading}
					type="button"
				>
					{discardLabel}
				</Button>
			)}
			{onSave && (
				<Button
					size="sm"
					onClick={onSave}
					disabled={!isDirty || isLoading}
					type="button"
				>
					{saveLabel}
				</Button>
			)}
		</div>
	);
}
