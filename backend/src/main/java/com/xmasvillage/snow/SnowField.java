package com.xmasvillage.snow;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.xmasvillage.ws.SessionRegistry;
import com.xmasvillage.zone.RoomManager;

/**
 * 마을(town) 눈사람 (서버 메모리). town 방마다 따로.
 * - 누구든 10번 치면 부서지고, 만든 지 10분 지나면 녹아서 사라진다.
 * - 눈덩이 던지기·맞기는 저장할 게 없어서 VillageWebSocketHandler 가 같은 방에 바로 전달한다.
 */
@Component
public class SnowField {

	public static final String ZONE = "town";
	static final long MELT_MS = 600_000;
	static final int HITS_TO_BREAK = 10;
	static final int MAX_PER_ROOM = 40;
	private static final double MAX_COORD = 4000;

	public record Snowman(long id, double x, double y, int hits, long createdAt) {
		public Map<String, Object> view() {
			Map<String, Object> m = new LinkedHashMap<>();
			m.put("id", id);
			m.put("x", x);
			m.put("y", y);
			m.put("hits", hits);
			m.put("createdAt", createdAt);
			return m;
		}
	}

	/** 치기 결과: 남은 눈사람(부서졌으면 null) */
	public record Hit(long id, int hits, boolean broken) {
	}

	private record Removed(int room, long id) {
	}

	private final SessionRegistry sessions;
	private final RoomManager rooms;
	private final Map<Integer, Map<Long, Snowman>> byRoom = new HashMap<>();
	private long nextId = 1;

	public SnowField(SessionRegistry sessions, RoomManager rooms) {
		this.sessions = sessions;
		this.rooms = rooms;
	}

	/** 눈사람 추가. 방이 가득 차면 null */
	public synchronized Snowman make(int room, double x, double y, long now) {
		Map<Long, Snowman> list = byRoom.computeIfAbsent(room, r -> new LinkedHashMap<>());
		if (list.size() >= MAX_PER_ROOM) {
			return null;
		}
		Snowman s = new Snowman(nextId++, clamp(x), clamp(y), 0, now);
		list.put(s.id(), s);
		return s;
	}

	/** 눈사람 치기. 없는 눈사람이면 null */
	public synchronized Hit hit(int room, long id) {
		Map<Long, Snowman> list = byRoom.get(room);
		Snowman s = list == null ? null : list.get(id);
		if (s == null) {
			return null;
		}
		int hits = s.hits() + 1;
		if (hits >= HITS_TO_BREAK) {
			list.remove(id);
			return new Hit(id, hits, true);
		}
		list.put(id, new Snowman(id, s.x(), s.y(), hits, s.createdAt()));
		return new Hit(id, hits, false);
	}

	/** zone_state.snowmen */
	public synchronized List<Map<String, Object>> snapshot(int room) {
		Map<Long, Snowman> list = byRoom.get(room);
		return list == null ? List.of() : list.values().stream().map(Snowman::view).toList();
	}

	/** 녹은 눈사람 정리 */
	@Scheduled(fixedDelay = 5_000)
	public void meltExpired() {
		for (Removed r : expire(System.currentTimeMillis())) {
			sessions.sendTo(rooms.sessionsIn(ZONE, r.room()),
					Map.of("type", "snowman_removed", "id", r.id(), "reason", "melted"));
		}
	}

	synchronized List<Removed> expire(long now) {
		List<Removed> out = new ArrayList<>();
		byRoom.forEach((room, list) -> list.values().removeIf(s -> {
			boolean old = now - s.createdAt() >= MELT_MS;
			if (old) {
				out.add(new Removed(room, s.id()));
			}
			return old;
		}));
		byRoom.values().removeIf(Map::isEmpty);
		return out;
	}

	private static double clamp(double v) {
		return Math.min(MAX_COORD, Math.max(0, v));
	}
}
