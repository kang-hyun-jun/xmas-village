package com.xmasvillage.guest;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

import org.springframework.stereotype.Component;

/**
 * "접속 중" 닉네임 관리 (서버 메모리).
 * - 게스트 생성 시 닉네임을 예약한다. WebSocket 연결 전이라도 2분간은 사용 중으로 본다.
 * - WebSocket 연결 동안 사용 중. 마지막 연결이 끊기면 해제.
 */
@Component
public class NicknameRegistry {

	static final Duration RESERVE_TTL = Duration.ofMinutes(2);

	private static final class Entry {
		Instant reservedAt = Instant.now();
		int connections;
	}

	private final Map<String, Entry> inUse = new HashMap<>();

	/** base 가 사용 중이면 base#2, base#3 ... 중 비어 있는 첫 값을 예약해 돌려준다. */
	public synchronized String reserve(String base) {
		removeExpired();
		String candidate = base;
		for (int n = 2; inUse.containsKey(candidate); n++) {
			candidate = base + "#" + n;
		}
		inUse.put(candidate, new Entry());
		return candidate;
	}

	public synchronized void connected(String nickname) {
		inUse.computeIfAbsent(nickname, k -> new Entry()).connections++;
	}

	public synchronized void disconnected(String nickname) {
		Entry e = inUse.get(nickname);
		if (e == null) {
			return;
		}
		e.connections--;
		if (e.connections <= 0) {
			inUse.remove(nickname);
		}
	}

	private void removeExpired() {
		Instant limit = Instant.now().minus(RESERVE_TTL);
		inUse.values().removeIf(e -> e.connections <= 0 && e.reservedAt.isBefore(limit));
	}
}
