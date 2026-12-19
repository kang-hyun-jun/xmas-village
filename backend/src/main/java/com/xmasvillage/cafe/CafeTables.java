package com.xmasvillage.cafe;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.xmasvillage.ws.SessionRegistry;
import com.xmasvillage.zone.RoomManager;
import com.xmasvillage.zone.RoomUser;

/**
 * 카페 테이블 (서버 메모리). 카페 방마다 4인 테이블 5개.
 * - 같은 카페 방 사람들에게 table_state, 같은 테이블 사람들에게 table_chat / table_topic
 * - 2명 이상 앉으면 주제 카드, 1명 이하가 되면 주제 사라짐, 90초 조용하면 새 주제
 */
@Component
public class CafeTables {

	public static final String ZONE = "cafe";
	public static final int TABLE_COUNT = 5;
	public static final int SEATS = 4;
	static final long TOPIC_COOLDOWN_MS = 20_000;
	static final long TOPIC_IDLE_MS = 90_000;

	public record SitResult(boolean ok, int table, int seat, String error) {
	}

	public record NextResult(boolean ok, String error) {
	}

	record Seat(String sessionId, long userId, String nickname, String avatar) {
	}

	private record Location(int room, int table) {
	}

	static final class Table {
		final int id;
		final Seat[] seats = new Seat[SEATS];
		Topic topic;
		final Set<String> used = new HashSet<>();
		int msgs;
		long lastActivity;
		long changedAt;
		final Map<String, Integer> votes = new HashMap<>();

		Table(int id) {
			this.id = id;
		}

		int seated() {
			int n = 0;
			for (Seat s : seats) {
				if (s != null) {
					n++;
				}
			}
			return n;
		}

		int indexOf(String sessionId) {
			for (int i = 0; i < SEATS; i++) {
				if (seats[i] != null && seats[i].sessionId().equals(sessionId)) {
					return i;
				}
			}
			return -1;
		}

		List<String> sessionIds() {
			List<String> ids = new ArrayList<>();
			for (Seat s : seats) {
				if (s != null) {
					ids.add(s.sessionId());
				}
			}
			return ids;
		}
	}

	private final SessionRegistry sessions;
	private final RoomManager rooms;
	private final TopicDeck deck;
	/** 카페 방 번호 -> (테이블 번호 -> 테이블) */
	private final Map<Integer, Map<Integer, Table>> byRoom = new HashMap<>();
	private final Map<String, Location> where = new HashMap<>();

	public CafeTables(SessionRegistry sessions, RoomManager rooms, TopicDeck deck) {
		this.sessions = sessions;
		this.rooms = rooms;
		this.deck = deck;
	}

	public synchronized SitResult sit(int room, RoomUser u, int tableId, Integer wantSeat, long now) {
		if (tableId < 1 || tableId > TABLE_COUNT) {
			return new SitResult(false, tableId, -1, "없는 테이블이에요");
		}
		Table t = table(room, tableId);
		int mine = t.indexOf(u.sessionId());
		if (mine >= 0) {
			return new SitResult(true, tableId, mine, null);
		}
		int seat = wantSeat != null && wantSeat >= 0 && wantSeat < SEATS && t.seats[wantSeat] == null ? wantSeat
				: firstFree(t);
		if (seat < 0) {
			return new SitResult(false, tableId, -1, "자리가 꽉 찼어요 (" + SEATS + "/" + SEATS + ")");
		}
		leave(u.sessionId(), u.nickname(), now); // 다른 테이블에 앉아 있었으면 먼저 일어남
		t.seats[seat] = new Seat(u.sessionId(), u.userId(), u.nickname(), u.avatar());
		where.put(u.sessionId(), new Location(room, tableId));
		broadcastTable(room, t);
		system(t, u.nickname() + "님이 앉았어요");
		syncTopic(t, u.sessionId(), now);
		return new SitResult(true, tableId, seat, null);
	}

	/** 앉아 있던 테이블에서 일어난다 (없으면 아무 일 없음) */
	public synchronized void leave(String sessionId, String nickname, long now) {
		Location loc = where.remove(sessionId);
		if (loc == null) {
			return;
		}
		Table t = table(loc.room(), loc.table());
		int i = t.indexOf(sessionId);
		if (i >= 0) {
			t.seats[i] = null;
		}
		t.votes.remove(sessionId);
		broadcastTable(loc.room(), t);
		system(t, nickname + "님이 자리를 떠났어요");
		syncTopic(t, null, now);
	}

	/** 테이블 채팅. 앉아 있지 않으면 false */
	public synchronized boolean chat(String sessionId, long userId, String nickname, String avatar, String text,
			long now) {
		Table t = tableOf(sessionId);
		if (t == null) {
			return false;
		}
		t.msgs++;
		t.lastActivity = now;
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "table_chat");
		payload.put("table", t.id);
		payload.put("userId", userId);
		payload.put("nickname", nickname);
		payload.put("avatar", avatar);
		payload.put("text", text);
		payload.put("system", false);
		payload.put("sentAt", Instant.ofEpochMilli(now));
		sessions.sendTo(t.sessionIds(), payload);
		return true;
	}

	public synchronized NextResult nextTopic(String sessionId, String nickname, long now) {
		Table t = tableOf(sessionId);
		if (t == null || t.topic == null) {
			return new NextResult(false, "두 명 이상 앉으면 주제를 바꿀 수 있어요");
		}
		long wait = TOPIC_COOLDOWN_MS - (now - t.changedAt);
		if (wait > 0) {
			return new NextResult(false, (long) Math.ceil(wait / 1000.0) + "초 뒤에 바꿀 수 있어요");
		}
		newTopic(t, nickname + "님이 주제를 바꿨어요", now);
		return new NextResult(true, null);
	}

	public synchronized void vote(String sessionId, int choice, long now) {
		Table t = tableOf(sessionId);
		if (t == null || t.topic == null || t.topic.options() == null || (choice != 0 && choice != 1)) {
			return;
		}
		t.votes.put(sessionId, choice);
		t.lastActivity = now;
		sendTopic(t, t.sessionIds());
	}

	/** zone_state 에 넣는 카페 방의 테이블 전체 상태: {"1": [seat|null x4], ...} */
	public synchronized Map<String, List<Object>> snapshot(int room) {
		Map<String, List<Object>> all = new LinkedHashMap<>();
		for (int id = 1; id <= TABLE_COUNT; id++) {
			all.put(String.valueOf(id), seatsView(table(room, id)));
		}
		return all;
	}

	/** 조용한 테이블에 새 주제 */
	@Scheduled(fixedDelay = 10_000)
	public void suggestForQuietTables() {
		tick(System.currentTimeMillis());
	}

	synchronized void tick(long now) {
		for (Map<Integer, Table> tables : byRoom.values()) {
			for (Table t : tables.values()) {
				if (t.topic != null && t.seated() >= 2 && now - t.lastActivity > TOPIC_IDLE_MS) {
					newTopic(t, "☕ 조용해서 새 주제를 가져왔어요", now);
				}
			}
		}
	}

	/** 테스트용 */
	synchronized Topic topicOf(int room, int tableId) {
		return table(room, tableId).topic;
	}

	// ---- 내부 ----

	private void syncTopic(Table t, String joinerSessionId, long now) {
		int n = t.seated();
		if (n >= 2 && t.topic == null) {
			newTopic(t, "🎁 대화 주제가 도착했어요", now);
		} else if (n >= 2 && joinerSessionId != null) {
			sendTopic(t, List.of(joinerSessionId));
		} else if (n < 2 && t.topic != null) {
			t.topic = null;
			t.votes.clear();
			sendTopic(t, t.sessionIds());
		}
		if (n == 0) {
			t.used.clear();
			t.msgs = 0;
		}
	}

	private void newTopic(Table t, String systemText, long now) {
		t.topic = deck.pick(TopicDeck.depthFor(t.msgs), t.used, ThreadLocalRandom.current());
		t.votes.clear();
		t.changedAt = now;
		t.lastActivity = now;
		sendTopic(t, t.sessionIds());
		system(t, systemText);
	}

	private void sendTopic(Table t, List<String> to) {
		int[] votes = new int[2];
		t.votes.values().forEach(v -> votes[v]++);
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "table_topic");
		payload.put("table", t.id);
		payload.put("topic", t.topic);
		payload.put("votes", votes);
		payload.put("changedAt", t.changedAt);
		sessions.sendTo(to, payload);
	}

	private void system(Table t, String text) {
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "table_chat");
		payload.put("table", t.id);
		payload.put("system", true);
		payload.put("text", text);
		payload.put("sentAt", Instant.now());
		sessions.sendTo(t.sessionIds(), payload);
	}

	private void broadcastTable(int room, Table t) {
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "table_state");
		payload.put("table", t.id);
		payload.put("seats", seatsView(t));
		sessions.sendTo(rooms.sessionsIn(ZONE, room), payload);
	}

	private static List<Object> seatsView(Table t) {
		List<Object> view = new ArrayList<>();
		for (Seat s : t.seats) {
			view.add(s == null ? null : Map.of("userId", s.userId(), "nickname", s.nickname(), "avatar", s.avatar()));
		}
		return view;
	}

	private Table tableOf(String sessionId) {
		Location loc = where.get(sessionId);
		return loc == null ? null : table(loc.room(), loc.table());
	}

	private Table table(int room, int id) {
		return byRoom.computeIfAbsent(room, r -> {
			Map<Integer, Table> m = new HashMap<>();
			for (int i = 1; i <= TABLE_COUNT; i++) {
				m.put(i, new Table(i));
			}
			return m;
		}).get(id);
	}

	private static int firstFree(Table t) {
		for (int i = 0; i < SEATS; i++) {
			if (t.seats[i] == null) {
				return i;
			}
		}
		return -1;
	}
}
