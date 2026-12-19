package com.xmasvillage.cafe;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.Set;
import java.util.random.RandomGenerator;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

/** 주제 카드 목록 (resources/topics.json, 프론트 shared/topics.ts 와 같은 내용) */
@Component
public class TopicDeck {

	private final List<Topic> topics;

	@Autowired
	public TopicDeck(ObjectMapper objectMapper) throws IOException {
		try (InputStream in = getClass().getResourceAsStream("/topics.json")) {
			this.topics = List.copyOf(objectMapper.readValue(in, new TypeReference<List<Topic>>() {
			}));
		}
	}

	TopicDeck(List<Topic> topics) {
		this.topics = List.copyOf(topics);
	}

	/** 대화가 10개 쌓일 때마다 한 단계 깊어진다 (1~3) */
	static int depthFor(int messages) {
		return Math.min(3, 1 + messages / 10);
	}

	/** depth 에서 안 쓴 주제 → 아무 depth 의 안 쓴 주제 → 다 썼으면 used 를 비우고 depth 에서 */
	Topic pick(int depth, Set<String> used, RandomGenerator random) {
		List<Topic> pool = topics.stream().filter(t -> t.depth() == depth && !used.contains(t.id())).toList();
		if (pool.isEmpty()) {
			pool = topics.stream().filter(t -> !used.contains(t.id())).toList();
		}
		if (pool.isEmpty()) {
			used.clear();
			pool = topics.stream().filter(t -> t.depth() == depth).toList();
		}
		Topic t = pool.get(random.nextInt(pool.size()));
		used.add(t.id());
		return t;
	}
}
