package com.xmasvillage.profile;

import java.util.List;

/** 추천 태그(3~5개)와 태그별 이유, 한 줄 요약. source 는 "ai" 또는 "rule" (AI 실패 시 규칙 기반) */
public record TagSuggestResponse(List<Suggestion> tags, String summary, String source) {

	public record Suggestion(String tag, String reason) {
	}
}
