package com.xmasvillage.talk;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.random.RandomGenerator;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

/** 태그별 대화 주제 (resources/tag-topics.json). 집마다 이미 나온 질문은 다 쓰기 전까지 다시 나오지 않는다. */
@Component
public class TagTopics {

	private final Map<String, List<String>> byTag;
	private final Map<Integer, Set<String>> usedByHouse = new HashMap<>();

	@Autowired
	public TagTopics(ObjectMapper objectMapper) throws IOException {
		try (InputStream in = getClass().getResourceAsStream("/tag-topics.json")) {
			this.byTag = Map.copyOf(objectMapper.readValue(in, new TypeReference<Map<String, List<String>>>() {
			}));
		}
	}

	TagTopics(Map<String, List<String>> byTag) {
		this.byTag = byTag;
	}

	public boolean has(String tag) {
		return byTag.containsKey(tag);
	}

	public synchronized String pick(int house, String tag, RandomGenerator random) {
		List<String> all = byTag.get(tag);
		Set<String> used = usedByHouse.computeIfAbsent(house, h -> new HashSet<>());
		List<String> pool = all.stream().filter(q -> !used.contains(q)).toList();
		if (pool.isEmpty()) {
			all.forEach(used::remove);
			pool = all;
		}
		String q = pool.get(random.nextInt(pool.size()));
		used.add(q);
		return q;
	}
}
