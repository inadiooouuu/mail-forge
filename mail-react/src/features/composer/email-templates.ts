export interface EmailTemplate {
	id: string;
	name: string;
	html: string;
}

const wrap = (inner: string) =>
	`<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#333333;max-width:600px;">${inner}</div>`;

export const EMAIL_TEMPLATES: EmailTemplate[] = [
	{
		id: "announcement",
		name: "Announcement",
		html: wrap(
			`<h2 style="margin:0 0 12px;font-size:20px;color:#111111;">Important announcement</h2>` +
				`<p style="margin:0 0 12px;">Hello everyone,</p>` +
				`<p style="margin:0 0 12px;">We are excited to share some news with you. Details follow below.</p>` +
				`<p style="margin:0;">Thank you for your continued support.</p>`,
		),
	},
	{
		id: "newsletter",
		name: "Newsletter",
		html: wrap(
			`<h2 style="margin:0 0 4px;font-size:20px;color:#111111;">Monthly newsletter</h2>` +
				`<p style="margin:0 0 16px;color:#777777;font-size:12px;">Edition #1 &middot; What is new this month</p>` +
				`<h3 style="margin:0 0 6px;font-size:16px;color:#111111;">Highlight one</h3>` +
				`<p style="margin:0 0 16px;">Short summary of the first story goes here.</p>` +
				`<h3 style="margin:0 0 6px;font-size:16px;color:#111111;">Highlight two</h3>` +
				`<p style="margin:0;">Short summary of the second story goes here.</p>`,
		),
	},
	{
		id: "meeting-invite",
		name: "Meeting invite",
		html: wrap(
			`<h2 style="margin:0 0 12px;font-size:20px;color:#111111;">You are invited to a meeting</h2>` +
				`<p style="margin:0 0 6px;"><strong>When:</strong> Date and time</p>` +
				`<p style="margin:0 0 6px;"><strong>Where:</strong> Location or video link</p>` +
				`<p style="margin:0 0 12px;"><strong>Agenda:</strong> Topics to cover</p>` +
				`<p style="margin:0;">Please reply to confirm your attendance.</p>`,
		),
	},
	{
		id: "welcome",
		name: "Welcome",
		html: wrap(
			`<h2 style="margin:0 0 12px;font-size:20px;color:#111111;">Welcome aboard!</h2>` +
				`<p style="margin:0 0 12px;">Hi there,</p>` +
				`<p style="margin:0 0 12px;">We are glad to have you with us. Here is how to get started.</p>` +
				`<p style="margin:0;">If you have any questions, just reply to this email.</p>`,
		),
	},
];
