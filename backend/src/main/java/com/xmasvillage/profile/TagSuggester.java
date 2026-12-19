package com.xmasvillage.profile;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.xmasvillage.common.ApiException;
import com.xmasvillage.guest.Profiles;

/**
 * 고정 질문에 대한 답을 Gemini 에게 보내 태그 목록 안에서 3~5개를 고르게 한다.
 * 키가 없거나, 느리거나(타임아웃), 이상한 답이 오면 선택지에 붙은 hints 를 세는 규칙 기반 추천으로 대신한다.
 * 키는 GEMINI_API_KEY 환경 변수로만 받는다.
 */
@Service
public class TagSuggester {

	private static final Logger log = LoggerFactory.getLogger(TagSuggester.class);
	static final int MIN = 3;
	static final int MAX_ANSWERS = 12;
	static final int TEXT_MAX = 100;
	static final int REASON_MAX = 60;

	private final ObjectMapper mapper;
	private final String apiKey;
	private final String model;
	private final RestClient http;

	public TagSuggester(ObjectMapper mapper, @Value("${app.gemini.api-key:}") String apiKey,
			@Value("${app.gemini.model:gemini-2.5-flash-lite}") String model,
			@Value("${app.gemini.timeout-ms:8000}") int timeoutMs) {
		this.mapper = mapper;
		this.apiKey = apiKey == null ? "" : apiKey.strip();
		this.model = model;
		SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
		f.setConnectTimeout(Duration.ofMillis(3000));
		f.setReadTimeout(Duration.ofMillis(timeoutMs));
		this.http = RestClient.builder().baseUrl("https://generativelanguage.googleapis.com").requestFactory(f).build();
	}

	public TagSuggestResponse suggest(TagSuggestRequest request) {
		List<TagSuggestRequest.Answer> answers = validate(request);
		if (!apiKey.isEmpty()) {
			try {
				TagSuggestResponse ai = parse(callGemini(prompt(answers)), answers);
				if (ai != null) {
					return ai;
				}
				log.warn("Gemini 응답에서 쓸 만한 태그를 찾지 못해 규칙 기반으로 추천합니다");
			} catch (Exception e) {
				log.warn("Gemini 호출 실패, 규칙 기반으로 추천합니다: {}", e.getClass().getSimpleName() + ": " + e.getMessage());
			}
		}
		return byRules(answers);
	}

	static List<TagSuggestRequest.Answer> validate(TagSuggestRequest request) {
		List<TagSuggestRequest.Answer> in = request == null || request.answers() == null ? List.of() : request.answers();
		if (in.isEmpty() || in.size() > MAX_ANSWERS) {
			throw ApiException.badRequest("ANSWERS_INVALID", "답변은 1~" + MAX_ANSWERS + "개여야 해요.");
		}
		List<TagSuggestRequest.Answer> out = new ArrayList<>();
		for (TagSuggestRequest.Answer a : in) {
			String q = a == null ? "" : (a.question() == null ? "" : a.question().strip());
			String ans = a == null ? "" : (a.answer() == null ? "" : a.answer().strip());
			if (q.isEmpty() || ans.isEmpty() || q.length() > TEXT_MAX || ans.length() > TEXT_MAX) {
				throw ApiException.badRequest("ANSWERS_INVALID", "질문과 답은 1~" + TEXT_MAX + "자여야 해요.");
			}
			List<String> hints = a.hints() == null ? List.of() : a.hints().stream().filter(Profiles.TAGS::contains).distinct().toList();
			out.add(new TagSuggestRequest.Answer(q, ans, hints));
		}
		return out;
	}

	String prompt(List<TagSuggestRequest.Answer> answers) {
		StringBuilder sb = new StringBuilder();
		sb.append("너는 크리스마스 마을 게임에서 처음 온 사람의 성향을 읽고 프로필 태그를 붙여 주는 도우미야.\n")
				.append("아래는 고정된 성향 질문과 그 사람이 고른 답이야. 답을 보고 이 사람에게 가장 잘 어울리는 태그를 ")
				.append(MIN).append("~").append(Profiles.TAGS_MAX).append("개 골라 줘.\n")
				.append("태그는 반드시 이 목록에서만 골라야 해: ").append(String.join(", ", Profiles.TAGS)).append("\n")
				.append("각 태그마다 어떤 답 때문에 골랐는지 반말이 아닌 다정한 존댓말로 ").append(REASON_MAX).append("자 이내 이유를 붙여 줘.\n")
				.append("summary 에는 이 사람을 한 문장(40자 이내)으로 따뜻하게 소개해 줘.\n")
				.append("JSON 으로만 답해: {\"tags\":[{\"tag\":\"...\",\"reason\":\"...\"}],\"summary\":\"...\"}\n\n");
		int i = 1;
		for (TagSuggestRequest.Answer a : answers) {
			sb.append(i++).append(". ").append(a.question()).append(" → ").append(a.answer()).append("\n");
		}
		return sb.toString();
	}

	private String callGemini(String prompt) {
		Map<String, Object> body = Map.of(
				"contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", prompt)))),
				"generationConfig", Map.of("responseMimeType", "application/json", "temperature", 0.6));
		return http.post().uri("/v1beta/models/{model}:generateContent", model)
				.header("x-goog-api-key", apiKey)
				.contentType(MediaType.APPLICATION_JSON)
				.body(body)
				.retrieve()
				.body(String.class);
	}

	/** Gemini 응답 본문에서 태그를 꺼낸다. 목록 밖 태그는 버리고, 모자라면 규칙 기반으로 채운다. 하나도 없으면 null */
	TagSuggestResponse parse(String raw, List<TagSuggestRequest.Answer> answers) throws Exception {
		JsonNode root = mapper.readTree(raw);
		String text = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
		text = text.strip();
		if (text.startsWith("```")) {
			text = text.replaceAll("^```(json)?", "").replaceAll("```$", "").strip();
		}
		if (text.isEmpty()) {
			return null;
		}
		JsonNode json = mapper.readTree(text);
		Map<String, String> picked = new LinkedHashMap<>();
		for (JsonNode t : json.path("tags")) {
			String tag = t.path("tag").asText("").strip().replaceFirst("^#", "");
			if (Profiles.TAGS.contains(tag) && !picked.containsKey(tag) && picked.size() < Profiles.TAGS_MAX) {
				picked.put(tag, cut(t.path("reason").asText(""), REASON_MAX));
			}
		}
		if (picked.isEmpty()) {
			return null;
		}
		if (picked.size() < MIN) {
			for (TagSuggestResponse.Suggestion s : byRules(answers).tags()) {
				if (picked.size() >= MIN) {
					break;
				}
				picked.putIfAbsent(s.tag(), s.reason());
			}
		}
		List<TagSuggestResponse.Suggestion> out = new ArrayList<>();
		picked.forEach((tag, reason) -> out.add(new TagSuggestResponse.Suggestion(tag, reason)));
		String summary = cut(json.path("summary").asText(""), 60);
		return new TagSuggestResponse(out, summary.isEmpty() ? null : summary, "ai");
	}

	/** 선택지에 붙은 hints 를 세어 많이 나온 순서로 최대 5개 (같으면 먼저 나온 것) */
	static TagSuggestResponse byRules(List<TagSuggestRequest.Answer> answers) {
		Map<String, Integer> score = new LinkedHashMap<>();
		Map<String, String> why = new LinkedHashMap<>();
		for (TagSuggestRequest.Answer a : answers) {
			for (String h : a.hints()) {
				score.merge(h, 1, Integer::sum);
				why.putIfAbsent(h, cut("'" + a.answer() + "'를 골랐어요", REASON_MAX));
			}
		}
		List<TagSuggestResponse.Suggestion> out = score.entrySet().stream()
				.sorted((x, y) -> y.getValue() - x.getValue())
				.limit(Profiles.TAGS_MAX)
				.map(e -> new TagSuggestResponse.Suggestion(e.getKey(), why.get(e.getKey())))
				.toList();
		return new TagSuggestResponse(out, null, "rule");
	}

	private static String cut(String s, int max) {
		String t = s == null ? "" : s.strip();
		return t.length() > max ? t.substring(0, max) : t;
	}
}
