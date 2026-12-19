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

	/**
	 * balance=true 면 밸런스 게임, false 면 일반 주제 중에서 고른다.
	 * depth 에서 안 쓴 것 → 아무 depth 의 안 쓴 것 → 다 썼으면 그 종류의 used 를 비우고 depth 에서
	 */
	Topic pick(boolean balance, int depth, Set<String> used, RandomGenerator random) {
		List<Topic> kind = topics.stream().filter(t -> (t.options() != null) == balance).toList();
		List<Topic> pool = kind.stream().filter(t -> t.depth() == depth && !used.contains(t.id())).toList();
		if (pool.isEmpty()) {
			pool = kind.stream().filter(t -> !used.contains(t.id())).toList();
		}
		if (pool.isEmpty()) {
			kind.forEach(t -> used.remove(t.id()));
			pool = kind.stream().filter(t -> t.depth() == depth).toList();
			if (pool.isEmpty()) {
				pool = kind;
			}
		}
		Topic t = pool.get(random.nextInt(pool.size()));
		used.add(t.id());
		return t;
	}
}
