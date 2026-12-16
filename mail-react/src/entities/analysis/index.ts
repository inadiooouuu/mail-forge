import { http } from "@/shared/lib/axios";
import type { AnalysisEchartsData } from "@/shared/types/models";

export function analysisEcharts(timeZone: number) {
	return http.get<unknown, AnalysisEchartsData>("/analysis/echarts", {
		params: { timeZone },
	});
}
