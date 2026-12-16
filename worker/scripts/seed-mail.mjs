#!/usr/bin/env node
/**
 * Seeds realistic mail into the local Postgres so the mailboxes are not empty.
 *
 *   pnpm db:seed:mail                          # add 40 mails per account for every user
 *   pnpm db:seed:mail -- --reset                # wipe previously seeded mails first
 *   pnpm db:seed:mail -- --user alice@example.com --per-account 80
 *
 * Rows are tagged with `message_id` starting with `seeded-`, which is what
 * `--reset` deletes. Nothing else in the database is touched.
 */
import { randomUUID } from "node:crypto";
import { faker } from "@faker-js/faker";
import pg from "pg";

const { Pool } = pg;

/** Mirrors `worker/src/const/entity-const.ts`. */
const EMAIL_TYPE = { RECEIVE: 0, SEND: 1 };
const EMAIL_STATUS = { RECEIVE: 0, SENT: 1, DELIVERED: 2, FAILED: 8 };
const UNREAD = { UNREAD: 0, READ: 1 };

const SEED_PREFIX = "seeded-";
const DATABASE_URL =
	process.env.DATABASE_URL ??
	"postgres://mailforge:mailforge@127.0.0.1:5433/mailforge";

const SENDER_DOMAINS = [
	"gmail.com",
	"outlook.com",
	"proton.me",
	"fastmail.com",
	"yahoo.com",
	"hey.com",
];

const SUBJECTS = [
	() => faker.company.catchPhrase(),
	() => `Re: ${faker.word.words({ count: { min: 2, max: 5 } })}`,
	() => `Invoice ${faker.string.alphanumeric({ length: 8, casing: "upper" })}`,
	() => `Your ${faker.commerce.productName().toLowerCase()} order has shipped`,
	() =>
		`[${faker.helpers.arrayElement(["Action required", "Reminder", "Notice", "FYI"])}] ${faker.word.words({ count: { min: 3, max: 6 } })}`,
	() => `${faker.word.adjective()} ${faker.word.noun()} update for ${faker.date.month()}`,
	() => faker.hacker.phrase(),
	() => `${faker.person.firstName()} shared a document with you`,
	() => `Meeting notes - ${faker.date.month()} ${faker.number.int({ min: 1, max: 28 })}`,
	() => `Your ${faker.date.month()} statement is ready`,
];

function parseArgs(argv) {
	const options = {
		perAccount: 40,
		reset: false,
		users: [],
		days: 90,
		seed: 20260101,
		starredRate: 0.15,
	};

	for (let i = 0; i < argv.length; i += 1) {
		const arg = argv[i];
		const [flag, inlineValue] = arg.split("=");
		const nextValue = () => inlineValue ?? argv[++i];

		switch (flag) {
			case "--per-account":
				options.perAccount = Number(nextValue());
				break;
			case "--user":
				options.users.push(...String(nextValue()).split(","));
				break;
			case "--days":
				options.days = Number(nextValue());
				break;
			case "--seed":
				options.seed = Number(nextValue());
				break;
			case "--reset":
				options.reset = true;
				break;
			case "--help":
			case "-h":
				printHelp();
				process.exit(0);
				break;
			default:
				if (arg.trim()) {
					console.error(`Unknown option: ${arg}`);
					printHelp();
					process.exit(1);
				}
		}
	}

	if (!Number.isFinite(options.perAccount) || options.perAccount < 1) {
		throw new Error("--per-account must be a positive number");
	}

	return options;
}

function printHelp() {
	console.log(`Seed mail into the local Postgres.

  --per-account <n>   mails generated per account (default 40)
  --user <emails>     only seed these users, comma separated
  --days <n>          spread mail over the last n days (default 90)
  --seed <n>          faker seed for repeatable data (default 20260101)
  --reset             delete previously seeded mail first
  -h, --help          show this help`);
}

/** `2026-02-14 09:31:07` — same shape as `CURRENT_TIMESTAMP::text`. */
function toTimestamp(date) {
	return date.toISOString().slice(0, 19).replace("T", " ");
}

function htmlFor(paragraphs) {
	return paragraphs.map((p) => `<p>${p}</p>`).join("\n");
}

function displayName(address) {
	return address.split("@")[0].replace(/[._-]+/g, " ");
}

const summarize = (text) =>
	text.length > 120 ? `${text.slice(0, 117)}...` : text;

function buildReceive(account, createTime) {
	const senderName = faker.person.fullName();
	const senderDomain = faker.helpers.arrayElement(SENDER_DOMAINS);
	const senderEmail = faker.internet
		.email({ firstName: senderName.split(" ")[0], lastName: senderName.split(" ")[1], provider: senderDomain })
		.toLowerCase();
	const paragraphs = faker.lorem.paragraphs({ min: 1, max: 3 }).split("\n\n");
	const subject = faker.helpers.arrayElement(SUBJECTS)();
	const toAddress = account.email;
	const recipient = [{ address: toAddress, name: account.name || "" }];

	return {
		send_email: senderEmail,
		name: senderName,
		sender_email: senderEmail,
		account_id: account.account_id,
		user_id: account.user_id,
		subject,
		code: "",
		text: summarize(paragraphs.join("\n\n")),
		content: htmlFor(paragraphs),
		cc: "[]",
		bcc: "[]",
		recipient: JSON.stringify(recipient),
		to_email: toAddress,
		to_name: account.name || displayName(toAddress),
		in_reply_to: "",
		relation: "",
		message_id: `${SEED_PREFIX}${randomUUID()}@${senderDomain}`,
		type: EMAIL_TYPE.RECEIVE,
		// ~8% of received mail looks like a failed relay, the rest arrived.
		status:
			faker.number.int({ min: 1, max: 100 }) <= 8
				? EMAIL_STATUS.FAILED
				: EMAIL_STATUS.RECEIVE,
		resend_email_id: null,
		message: "",
		unread: faker.helpers.weightedArrayElement([
			{ value: UNREAD.UNREAD, weight: 3 },
			{ value: UNREAD.READ, weight: 7 },
		]),
		create_time: createTime,
		is_del: 0,
	};
}

function buildSend(account, createTime) {
	const recipients = [];
	const seen = new Set();
	const recipientCount = faker.number.int({ min: 1, max: 3 });
	for (let i = 0; i < recipientCount; i += 1) {
		const address = faker.internet
			.email({ provider: faker.helpers.arrayElement(SENDER_DOMAINS) })
			.toLowerCase();
		if (seen.has(address)) continue;
		seen.add(address);
		recipients.push({ address, name: "" });
	}
	const paragraphs = faker.lorem.paragraphs({ min: 1, max: 2 }).split("\n\n");
	const subject = faker.helpers.arrayElement(SUBJECTS)();

	return {
		send_email: account.email,
		name: account.name || displayName(account.email),
		sender_email: account.email,
		account_id: account.account_id,
		user_id: account.user_id,
		subject,
		code: "",
		text: summarize(paragraphs.join("\n\n")),
		content: htmlFor(paragraphs),
		cc: "[]",
		bcc: "[]",
		recipient: JSON.stringify(recipients),
		to_email: recipients[0]?.address ?? "",
		to_name: "",
		in_reply_to: "",
		relation: "",
		message_id: `${SEED_PREFIX}${randomUUID()}@${account.email.split("@")[1]}`,
		type: EMAIL_TYPE.SEND,
		status: faker.helpers.weightedArrayElement([
			{ value: EMAIL_STATUS.DELIVERED, weight: 8 },
			{ value: EMAIL_STATUS.SENT, weight: 2 },
		]),
		resend_email_id: null,
		message: "",
		unread: UNREAD.READ,
		create_time: createTime,
		is_del: 0,
	};
}

const EMAIL_COLUMNS = [
	"send_email",
	"name",
	"sender_email",
	"account_id",
	"user_id",
	"subject",
	"code",
	"text",
	"content",
	"cc",
	"bcc",
	"recipient",
	"to_email",
	"to_name",
	"in_reply_to",
	"relation",
	"message_id",
	"type",
	"status",
	"resend_email_id",
	"message",
	"unread",
	"create_time",
	"is_del",
];

async function loadAccounts(client, users) {
	const { rows } = await client.query(
		`SELECT a.account_id, a.user_id, a.email, a.name
		   FROM public.account a
		   JOIN public."user" u ON u.user_id = a.user_id
		  WHERE a.is_del = 0
		    AND u.is_del = 0
		    AND ($1::text[] = '{}' OR u.email = ANY($1::text[]))
		  ORDER BY a.account_id`,
		[users],
	);
	return rows;
}

async function resetSeededMail(client) {
	const stars = await client.query(
		`DELETE FROM public.star
		  WHERE email_id IN (SELECT email_id FROM public.email WHERE message_id LIKE $1)`,
		[`${SEED_PREFIX}%`],
	);
	const mails = await client.query(
		`DELETE FROM public.email WHERE message_id LIKE $1`,
		[`${SEED_PREFIX}%`],
	);
	return { stars: stars.rowCount, mails: mails.rowCount };
}

async function refreshLatestEmailTime(client, accountIds) {
	if (!accountIds.length) return;
	await client.query(
		`UPDATE public.account a
		    SET latest_email_time = (
		      SELECT max(e.create_time) FROM public.email e WHERE e.account_id = a.account_id AND e.is_del = 0
		    )
		  WHERE a.account_id = ANY($1::int[])`,
		[accountIds],
	);
}

async function seedAccount(client, account, options) {
	const count = options.perAccount;
	const now = Date.now();
	const from = now - options.days * 24 * 60 * 60 * 1000;

	const times = faker.helpers
		.multiple(() => faker.date.between({ from, to: now }), { count })
		.sort((a, b) => a.getTime() - b.getTime());

	const inserted = [];
	for (const time of times) {
		const createTime = toTimestamp(time);
		const isReceive = faker.number.int({ min: 1, max: 100 }) <= 65;
		const row = isReceive
			? buildReceive(account, createTime)
			: buildSend(account, createTime);

		const placeholders = EMAIL_COLUMNS.map((_, index) => `$${index + 1}`);
		const { rows } = await client.query(
			`INSERT INTO public.email (${EMAIL_COLUMNS.join(", ")})
			 VALUES (${placeholders.join(", ")})
			 RETURNING email_id, type, create_time`,
			EMAIL_COLUMNS.map((column) => row[column]),
		);
		inserted.push(rows[0]);
	}

	const received = inserted.filter((r) => r.type === EMAIL_TYPE.RECEIVE);
	const starred = faker.helpers.arrayElements(received, {
		min: 0,
		max: Math.max(0, Math.round(received.length * options.starredRate)),
	});
	for (const mail of starred) {
		await client.query(
			`INSERT INTO public.star (user_id, email_id, create_time) VALUES ($1, $2, $3)`,
			[account.user_id, mail.email_id, mail.create_time],
		);
	}

	return {
		received: received.length,
		sent: inserted.length - received.length,
		starred: starred.length,
	};
}

async function main() {
	const options = parseArgs(process.argv.slice(2));
	faker.seed(options.seed);

	const pool = new Pool({ connectionString: DATABASE_URL, max: 1 });
	const client = await pool.connect();

	try {
		await client.query("BEGIN");

		if (options.reset) {
			const deleted = await resetSeededMail(client);
			console.log(
				`Reset: removed ${deleted.mails} seeded mails and ${deleted.stars} stars.`,
			);
		}

		const accounts = await loadAccounts(client, options.users);
		if (!accounts.length) {
			await client.query("ROLLBACK");
			console.error(
				options.users.length
					? `No accounts found for: ${options.users.join(", ")}`
					: "No accounts found. Run `pnpm db:seed:pg` first to create the demo users.",
			);
			process.exitCode = 1;
			return;
		}

		let totals = { received: 0, sent: 0, starred: 0 };
		for (const account of accounts) {
			const result = await seedAccount(client, account, options);
			totals = {
				received: totals.received + result.received,
				sent: totals.sent + result.sent,
				starred: totals.starred + result.starred,
			};
			console.log(
				`${account.email.padEnd(24)} ${String(result.received).padStart(4)} received  ${String(result.sent).padStart(4)} sent  ${String(result.starred).padStart(3)} starred`,
			);
		}

		await refreshLatestEmailTime(
			client,
			accounts.map((a) => a.account_id),
		);

		await client.query("COMMIT");
		console.log(
			`\nDone: ${totals.received + totals.sent} mails across ${accounts.length} accounts (${totals.starred} starred).`,
		);
	} catch (error) {
		await client.query("ROLLBACK").catch(() => {});
		throw error;
	} finally {
		client.release();
		await pool.end();
	}
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
