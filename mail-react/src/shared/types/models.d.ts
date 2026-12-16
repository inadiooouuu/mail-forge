export interface Role {
	roleId: number;
	name: string;
	sendType: "ban" | "internal" | "day" | "count" | string;
	sendCount: number;
	accountCount: number;
	banEmail?: string;
	isDefault?: number;
}

export interface Account {
	accountId: number;
	userId: number;
	email: string;
	name: string;
	allReceive: number;
	sort?: number;
	createTime?: string;
}

export interface User {
	userId: number;
	email: string;
	name: string;
	status: number;
	type: number;
	sendCount: number;
	createTime: string;
	account: Account;
	role: Role;
	permKeys: string[];
}

export interface Attachment {
	attId?: number;
	filename: string;
	mimeType?: string;
	size?: number;
	key?: string;
	content?: string;
	cid?: string;
}

export interface Email {
	emailId: number;
	accountId: number;
	userId?: number;
	sendEmail: string;
	name: string;
	recipient: string;
	subject: string;
	content: string;
	text: string;
	createTime: string;
	type: number;
	unread: number;
	isStar?: number;
	status?: number;
	attList?: Attachment[];
	listText?: string;
}

export interface WebsiteConfig {
	title: string;
	r2Domain: string;
	background?: string;
	loginOpacity?: number;
	domainList: string[];
	register?: number;
	addEmail?: number;
	manyEmail?: number;
	send?: number;
	loginVerify?: number;
	registerVerify?: number;
	addEmailVerify?: number;
	addVerifyOpen?: boolean;
	siteKey?: string;
	autoRefresh?: number;
	minEmailPrefix?: number;
	regKey?: number;
	loginDomain?: number;
	projectLink?: boolean;
	notice?: number;
	noticeTitle?: string;
	noticeContent?: string;
	noticeType?: string;
	noticeDuration?: number;
	noticePosition?: string;
	noticeOffset?: number;
	noticeWidth?: number;
	linuxdoSwitch?: number;
	githubSwitch?: number;
	googleSwitch?: number;
	linuxdoClientId?: string;
	githubClientId?: string;
	googleClientId?: string;
}

export interface SystemSetting extends WebsiteConfig {
	receive: number;
	syncDelete: number;
	noRecipient: number;
	resendTokens: Record<string, string>;
	emailPrefixFilter: string[];
	blackSubject: string;
	blackContent: string;
	blackFrom: string;
	autoCleanDays: number;
	autoCleanExclude: string;
	tgBotStatus: number;
	tgBotToken: string;
	tgChatId: string;
	tgMsgFrom: string;
	tgMsgTo: string;
	tgMsgText: string;
	forwardStatus: number;
	forwardEmail: string;
	ruleType: number;
	ruleEmail: string;
	webhookStatus: number;
	webhookUrl: string;
	webhookSecret: string;
	webhookRetry: number;
	bucket: string;
	region: string;
	endpoint: string;
	s3AccessKey: string;
	s3SecretKey: string;
	forcePathStyle: number;
	customDomain: string;
	storageType?: string;
	hasR2?: boolean;
	hasCfEmail?: boolean;
	secretKey: string;
	regVerifyCount: number;
	loginVerifyCount: number;
	addVerifyCount: number;
	aiCode: number;
	aiCodeFilter: string;
	linuxdoClientSecret: string;
	githubClientSecret: string;
	googleClientSecret: string;
}

export interface AnalysisEchartsData {
	numberCount: {
		userTotal: number;
		accountTotal: number;
		sendTotal: number;
		receiveTotal: number;
		delEmailTotal: number;
		normalUserTotal: number;
		banUserTotal: number;
		daySendTotal: number;
	};
	userDayCount: Array<{ day: string; total: number }>;
	emailDayCount: Array<{ day: string; type: number; total: number }>;
}

export interface RegKey {
	regKeyId: number;
	code: string;
	count: number;
	expireTime?: string;
	roleId?: number;
	createTime?: string;
}
