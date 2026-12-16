import { useEffect, useRef } from "react";

export function ShadowHtmlViewer({ html }: { html: string }) {
	const hostRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const host = hostRef.current;
		if (!host) return;
		const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
		shadow.innerHTML = `
			<style>
				:host { display: block; overflow-x: auto; font-family: system-ui, sans-serif; line-height: 1.6; }
				img { max-width: 100%; height: auto; }
			</style>
			${html || ""}
		`;
	}, [html]);

	return <div ref={hostRef} className="w-full" />;
}
