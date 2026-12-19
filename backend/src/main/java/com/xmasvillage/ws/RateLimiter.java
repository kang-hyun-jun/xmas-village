package com.xmasvillage.ws;

import java.util.ArrayDeque;
import java.util.Deque;

/** 한 세션용 도배 방지: 최소 간격 + "window 안에 max 개까지". 세션마다 인스턴스를 만든다. */
public class RateLimiter {

	private final long minIntervalMs;
	private final long windowMs;
	private final int max;
	private final Deque<Long> times = new ArrayDeque<>();

	public RateLimiter(long minIntervalMs, long windowMs, int max) {
		this.minIntervalMs = minIntervalMs;
		this.windowMs = windowMs;
		this.max = max;
	}

	/** 채팅: 0.5초에 1개, 5초에 5개 */
	public static RateLimiter chat() {
		return new RateLimiter(500, 5_000, 5);
	}

	/** 감정표현: 3초에 4개 */
	public static RateLimiter emote() {
		return new RateLimiter(0, 3_000, 4);
	}

	public synchronized boolean tryAcquire(long nowMs) {
		Long last = times.peekLast();
		if (last != null && nowMs - last < minIntervalMs) {
			return false;
		}
		while (!times.isEmpty() && nowMs - times.peekFirst() >= windowMs) {
			times.pollFirst();
		}
		if (times.size() >= max) {
			return false;
		}
		times.addLast(nowMs);
		return true;
	}
}
