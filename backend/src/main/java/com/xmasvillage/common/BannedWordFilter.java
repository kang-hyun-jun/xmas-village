package com.xmasvillage.common;

import java.util.List;
import java.util.Locale;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * 금칙어 필터 자리. 지금은 application.yml 의 app.moderation.banned-words 목록에 대한 단순 포함 검사.
 * 공백을 지우고 소문자로 비교한다 ("바 보" 도 걸림).
 */
@Component
@EnableConfigurationProperties(ModerationProperties.class)
public class BannedWordFilter {

	private final List<String> words;

	public BannedWordFilter(ModerationProperties properties) {
		List<String> raw = properties.bannedWords() == null ? List.of() : properties.bannedWords();
		this.words = raw.stream().map(BannedWordFilter::normalize).filter(w -> !w.isEmpty()).toList();
	}

	public boolean containsBannedWord(String text) {
		String normalized = normalize(text);
		return words.stream().anyMatch(normalized::contains);
	}

	private static String normalize(String s) {
		return s == null ? "" : s.replaceAll("\\s+", "").toLowerCase(Locale.ROOT);
	}
}
