package com.xmasvillage.profile;

import java.util.List;

/**
 * 고정된 성향 질문에 대한 답. hints 는 그 선택지에 미리 붙여 둔 태그로, AI 가 실패했을 때 규칙 기반 추천에 쓴다.
 */
public record TagSuggestRequest(List<Answer> answers) {

	public record Answer(String question, String answer, List<String> hints) {
	}
}
