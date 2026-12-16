import Dexie, { type Table } from "dexie";

export interface LocalDraft {
	draftId?: number;
	accountId?: number;
	to: string;
	subject: string;
	content: string;
	text: string;
	createTime: number;
}

export interface LocalDraftAttachment {
	draftId: number;
	files: Array<{
		filename: string;
		mimeType: string;
		size: number;
		content: string;
	}>;
}

class MailDraftDb extends Dexie {
	draft!: Table<LocalDraft, number>;
	att!: Table<LocalDraftAttachment, number>;

	constructor(dbName: string) {
		super(dbName);
		this.version(1).stores({
			draft: "++draftId,createTime",
			att: "draftId",
		});
	}
}

let cachedDb: MailDraftDb | null = null;
let cachedEmail = "";

export function getDraftDb(userEmail?: string): MailDraftDb | null {
	if (!userEmail) return null;
	if (cachedDb && cachedEmail === userEmail) return cachedDb;
	cachedEmail = userEmail;
	cachedDb = new MailDraftDb(userEmail);
	return cachedDb;
}
