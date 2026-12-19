package com.xmasvillage.profile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.xmasvillage.common.ApiException;

class TagSuggesterTest {

	private final TagSuggester suggester = new TagSuggester(new ObjectMapper(), "", "m", 1000);

	private static TagSuggestRequest.Answer a(String answer, String... hints) {
		return new TagSuggestRequest.Answer("질문", answer, List.of(hints));
	}

	@Test
	void withoutKeyUsesRulesFromHints() {
		TagSuggestResponse r = suggester.suggest(new TagSuggestRequest(List.of(
				a("이불 속 영화", "영화", "집콕"), a("밤새 수다", "야행성", "수다쟁이", "집콕"), a("고양이", "고양이", "없는태그"))));
		assertThat(r.source()).isEqualTo("rule");
		assertThat(r.tags()).extracting(TagSuggestResponse.Suggestion::tag).first().isEqualTo("집콕");
		assertThat(r.tags()).extracting(TagSuggestResponse.Suggestion::tag).doesNotContain("없는태그").hasSizeLessThanOrEqualTo(5);
	}

	@Test
	void parsesGeminiAndDropsUnknownTags() throws Exception {
		String inner = "{\"tags\":[{\"tag\":\"#영화\",\"reason\":\"영화를 골랐어요\"},{\"tag\":\"우주\",\"reason\":\"x\"},{\"tag\":\"영화\",\"reason\":\"dup\"}],\"summary\":\"밤을 사랑하는 영화인\"}";
		String raw = new ObjectMapper().writeValueAsString(java.util.Map.of("candidates",
				List.of(java.util.Map.of("content", java.util.Map.of("parts", List.of(java.util.Map.of("text", inner)))))));
		TagSuggestResponse r = suggester.parse(raw, List.of(a("x", "고양이", "음악"), a("y", "음악")));
		assertThat(r.source()).isEqualTo("ai");
		// 영화 하나뿐이라 규칙 기반(음악, 고양이)으로 3개까지 채운다
		assertThat(r.tags()).extracting(TagSuggestResponse.Suggestion::tag).containsExactly("영화", "음악", "고양이");
		assertThat(r.summary()).isEqualTo("밤을 사랑하는 영화인");
	}

	@Test
	void garbageFromGeminiGivesNull() throws Exception {
		String raw = "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"{\\\"tags\\\":[{\\\"tag\\\":\\\"우주\\\"}]}\"}]}}]}";
		assertThat(suggester.parse(raw, List.of(a("x")))).isNull();
	}

	@Test
	void rejectsBadInput() {
		assertThatThrownBy(() -> suggester.suggest(new TagSuggestRequest(List.of()))).isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> suggester.suggest(new TagSuggestRequest(List.of(a(""))))).isInstanceOf(ApiException.class);
	}
}
