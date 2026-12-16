import DOMPurify from "dompurify";

let hookRegistered = false;

function ensureHook() {
	if (hookRegistered) return;
	hookRegistered = true;
	DOMPurify.addHook("afterSanitizeAttributes", (node) => {
		if (
			node.tagName !== "A" ||
			node.getAttribute("target")?.toLowerCase() !== "_blank"
		) {
			return;
		}
		const rel = new Set(
			(node.getAttribute("rel") || "").split(/\s+/).filter(Boolean),
		);
		rel.add("noopener");
		rel.add("noreferrer");
		node.setAttribute("rel", [...rel].join(" "));
	});
}

export function sanitizeEmailHtml(html: string): string {
	if (!html) return html;
	ensureHook();
	return DOMPurify.sanitize(html, {
		WHOLE_DOCUMENT: true,
		ADD_ATTR: ["target"],
	});
}

const IMAGE_URL_ATTRIBUTES = [
	"src",
	"poster",
	"background",
	"data-src",
	"data-original",
	"data-lazy-src",
];
const IMAGE_TAGS = "img,source,video,audio,track,input";

function emailProxyUrl(value: string | null, emailId: number): string {
	const original = String(value || "").trim();
	if (!original || /^(data:|blob:|cid:|#|\/)/i.test(original)) {
		return value ?? "";
	}
	try {
		const normalized = original.startsWith("//") ? `https:${original}` : original;
		const url = new URL(normalized);
		if (
			!["http:", "https:"].includes(url.protocol) ||
			url.username ||
			url.password
		) {
			return value ?? "";
		}
		return (
			"/proxy?" +
			new URLSearchParams({ url: normalized, emailId: String(emailId) })
		);
	} catch {
		return value ?? "";
	}
}

function hasZeroWidth(image: HTMLImageElement): boolean {
	const width = (
		image.style.getPropertyValue("width") ||
		image.getAttribute("width") ||
		""
	)
		.replace(/\s*!important$/i, "")
		.trim();
	return /^(?:0+(?:\.0+)?|\.0+)(?:px|%)?$/i.test(width);
}

function isExternalImageUrl(value: string | null): boolean {
	const url = String(value || "").trim();
	if (/^https?:\/\//i.test(url) || url.startsWith("//")) return true;
	try {
		const resolved = new URL(url, window.location.origin);
		return resolved.pathname === "/proxy" && resolved.searchParams.has("url");
	} catch {
		return false;
	}
}

function hasExternalImageSource(element: Element): boolean {
	if (
		IMAGE_URL_ATTRIBUTES.some((attr) =>
			isExternalImageUrl(element.getAttribute(attr)),
		)
	) {
		return true;
	}
	return String(element.getAttribute("srcset") || "")
		.split(",")
		.some((candidate) =>
			isExternalImageUrl(candidate.trim().split(/\s+/, 1)[0] ?? ""),
		);
}

function rewriteEmailImageSrcset(value: string | null, emailId: number): string {
	return String(value || "")
		.split(",")
		.map((candidate) => {
			const parts = candidate.trim().split(/\s+/);
			if (parts[0]) parts[0] = emailProxyUrl(parts[0], emailId);
			return parts.join(" ");
		})
		.join(", ");
}

function rewriteEmailImageCss(css: string | null, emailId: number): string {
	return String(css || "").replace(
		/url\(\s*(['"]?)(.*?)\1\s*\)/gi,
		(match, quote: string, value: string) => {
			const rewritten = emailProxyUrl(value, emailId);
			return rewritten === value ? match : `url(${quote}${rewritten}${quote})`;
		},
	);
}

export function proxyEmailImages(html: string, emailId: number): string {
	if (!html || !emailId) return html;
	const doc = new DOMParser().parseFromString(String(html), "text/html");

	for (const image of doc.querySelectorAll("img")) {
		if (!hasZeroWidth(image)) continue;
		const picture =
			image.parentElement?.localName === "picture" ? image.parentElement : null;
		const hasExt =
			hasExternalImageSource(image) ||
			Boolean(
				picture &&
					Array.from(picture.querySelectorAll("source")).some(
						hasExternalImageSource,
					),
			);
		if (hasExt) (picture || image).remove();
	}

	for (const element of doc.querySelectorAll(IMAGE_TAGS)) {
		for (const attr of IMAGE_URL_ATTRIBUTES) {
			if (element.hasAttribute(attr)) {
				element.setAttribute(
					attr,
					emailProxyUrl(element.getAttribute(attr), emailId),
				);
			}
		}
		if (element.hasAttribute("srcset")) {
			element.setAttribute(
				"srcset",
				rewriteEmailImageSrcset(element.getAttribute("srcset"), emailId),
			);
		}
	}

	for (const element of doc.querySelectorAll("[background]")) {
		element.setAttribute(
			"background",
			emailProxyUrl(element.getAttribute("background"), emailId),
		);
	}
	for (const element of doc.querySelectorAll("[style]")) {
		element.setAttribute(
			"style",
			rewriteEmailImageCss(element.getAttribute("style"), emailId),
		);
	}
	for (const element of doc.querySelectorAll("style")) {
		element.textContent = rewriteEmailImageCss(element.textContent, emailId);
	}

	return doc.documentElement.outerHTML;
}
