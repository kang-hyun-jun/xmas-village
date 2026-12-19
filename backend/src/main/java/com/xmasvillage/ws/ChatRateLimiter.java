package com.xmasvillage.ws;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;

/** 도배 방지: 세션당 0.5초에 1개, 5초에 5개까지. */
@Component
public class ChatRateLimiter {

	static final long MIN_INTERVAL_MS = 500;
	static final long WINDOW_MS = 5_000;
	static final int MAX_IN_WINDOW = 5;

	private final Map<String, Deque<Long>> history = new ConcurrentHashMap<>();

	public boolean tryAcquire(String sessionId, long nowMs) {
		Deque<Long> times = history.computeIfAbsent(sessionId, k -> new ArrayDeque<>());
		synchronized (times) {
			Long last = times.peekLast();
			if (last != null && nowMs - last < MIN_INTERVAL_MS) {
				return false;
			}
			while (!times.isEmpty() && nowMs - times.peekFirst() >= WINDOW_MS) {
				times.pollFirst();
			}
			if (times.size() >= MAX_IN_WINDOW) {
				return false;
			}
			times.addLast(nowMs);
			return true;
		}
	}

	public void remove(String sessionId) {
		history.remove(sessionId);
	}
}
