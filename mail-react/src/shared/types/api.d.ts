export interface ApiResponse<T = unknown> {
	code: number;
	message: string;
	data: T;
}

export interface PaginationParams {
	num?: number;
	size?: number;
	[key: string]: unknown;
}

export interface CursorEmailParams {
	accountId: number;
	allReceive?: number;
	emailId: number;
	timeSort?: number;
	size: number;
	type: number;
	full: 0 | 1;
	searchType?: string;
	text?: string;
	startDate?: string;
	endDate?: string;
}
