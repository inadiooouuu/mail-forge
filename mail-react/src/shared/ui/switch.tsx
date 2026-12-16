import { cn } from "@/shared/lib/utils";

export enum SwitchSize {
	SM = "sm",
	DEFAULT = "default",
	LG = "lg",
	XL = "xl",
}

export interface SwitchProps {
	checked: boolean;
	onCheckedChange: (checked: boolean) => void;
	size?: SwitchSize;
	disabled?: boolean;
	className?: string;
	"aria-label"?: string;
}

export function Switch({
	checked,
	onCheckedChange,
	size = SwitchSize.DEFAULT,
	disabled,
	className,
	"aria-label": ariaLabel,
}: SwitchProps) {
	const state = checked ? "checked" : "unchecked";
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			aria-label={ariaLabel}
			disabled={disabled}
			data-slot="switch"
			data-state={state}
			data-size={size}
			onClick={() => onCheckedChange(!checked)}
			className={cn(
				"peer group/switch relative inline-flex shrink-0 cursor-pointer items-center rounded-[5px] p-0 ring transition-colors duration-150 ease-out outline-none [corner-shape:squircle] focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 supports-[corner-shape:squircle]:rounded-[10px] motion-reduce:transition-none",
				"data-[state=checked]:bg-blue-primary data-[state=checked]:ring-blue-primary data-[state=unchecked]:bg-muted data-[state=unchecked]:ring-border",
				"data-[size=sm]:h-3.5 data-[size=sm]:w-7",
				"data-[size=default]:h-4.5 data-[size=default]:w-9",
				"data-[size=lg]:h-6 data-[size=lg]:w-12",
				"data-[size=xl]:h-7 data-[size=xl]:w-14",
				className,
			)}
		>
			<span
				data-slot="switch-thumb"
				data-state={state}
				className={cn(
					"pointer-events-none absolute inset-y-0 left-0 block rounded-[5px] bg-background shadow-[0_0_1px_0.5px_rgb(0_0_0/0.1),0_1px_2px_rgb(0_0_0/0.15)] transition-transform duration-150 ease-out [corner-shape:squircle] data-[state=checked]:translate-x-full supports-[corner-shape:squircle]:rounded-[10px] motion-reduce:transition-none",
					"group-data-[size=sm]/switch:w-3.5",
					"group-data-[size=default]/switch:w-4.5",
					"group-data-[size=lg]/switch:w-6",
					"group-data-[size=xl]/switch:w-7",
				)}
			/>
		</button>
	);
}
