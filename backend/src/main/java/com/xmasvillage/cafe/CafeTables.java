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
 * - 방장: 테이블에 가장 먼저 앉은 사람. 방장이 일어나면 다음으로 오래 앉은 사람.
 * - 2명 이상 앉으면 방장이 대화 방식을 고른다: balance(밸런스 게임, 투표 시간 제한) / topic(주제 추천, 시간 제한 없음)
 * - 방장이 다시 고르면 새 카드. 1명 이하가 되면 카드와 방식이 초기화된다.
 * - 같은 카페 방 사람들에게 table_state, 같은 테이블 사람들에게 table_chat / table_topic
 */
@Component
public class CafeTables {

	public static final String ZONE = "cafe";
	public static final int TABLE_COUNT = 5;
	public static final int SEATS = 4;
	public static final String MODE_BALANCE = "balance";
	public static final String MODE_TOPIC = "topic";
	static final long BALANCE_VOTE_MS = 30_000;

	public record SitResult(boolean ok, int table, int seat, String error) {
	}

	public record Result(boolean ok, String error) {
	}

	record Seat(String sessionId, long userId, String nickname, String avatar) {
	}

	private record Location(int room, int table) {
	}

	static final class Table {
		final int id;
		final Seat[] seats = new Seat[SEATS];
		/** 앉은 순서 (첫 번째가 방장) */
		final List<String> order = new ArrayList<>();
		String mode;
		Topic topic;
		/** 밸런스 게임 투표 마감 시각 (epoch ms), 일반 주제는 0 */
		long deadline;
		boolean closed;
		final Set<String> used = new HashSet<>();
		int msgs;
		long changedAt;
		final Map<String, Integer> votes = new HashMap<>();

		Table(int id) {
			this.id = id;
		}

		int seated() {
			return order.size();
		}

		Seat seatOf(String sessionId) {
			for (Seat s : seats) {
				if (s != null && s.sessionId().equals(sessionId)) {
					return s;
				}
			}
			return null;
		}

		int indexOf(String sessionId) {
			for (int i = 0; i < SEATS; i++) {
				if (seats[i] != null && seats[i].sessionId().equals(sessionId)) {
					return i;
				}
			}
			return -1;
		}

		Seat host() {
			return order.isEmpty() ? null : seatOf(order.get(0));
		}

		List<String> sessionIds() {
			return new ArrayList<>(order);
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
		t.order.add(u.sessionId());
		where.put(u.sessionId(), new Location(room, tableId));
		broadcastTable(room, t);
		system(t, u.nickname() + "님이 앉았어요");
		if (t.seated() == 2 && t.mode == null) {
			system(t, "방장 " + t.host().nickname() + "님이 밸런스 게임과 주제 추천 중에 고를 수 있어요");
		} else if (t.topic != null) {
			sendTopic(t, List.of(u.sessionId()));
		}
		return new SitResult(true, tableId, seat, null);
	}

	/** 앉아 있던 테이블에서 일어난다 (없으면 아무 일 없음) */
	public synchronized void leave(String sessionId, String nickname, long now) {
		Location loc = where.remove(sessionId);
		if (loc == null) {
			return;
		}
		Table t = table(loc.room(), loc.table());
		boolean wasHost = !t.order.isEmpty() && t.order.get(0).equals(sessionId);
		int i = t.indexOf(sessionId);
		if (i >= 0) {
			t.seats[i] = null;
		}
		t.order.remove(sessionId);
		t.votes.remove(sessionId);
		broadcastTable(loc.room(), t);
		system(t, nickname + "님이 자리를 떠났어요");
		if (wasHost && t.host() != null) {
			system(t, t.host().nickname() + "님이 새 방장이 됐어요");
		}
		if (t.seated() < 2) {
			boolean hadTopic = t.topic != null;
			resetCard(t);
			if (hadTopic) {
				sendTopic(t, t.sessionIds());
			}
		}
		if (t.seated() == 0) {
			t.used.clear();
			t.msgs = 0;
		}
	}

	/** 방장이 대화 방식을 고른다. 다시 고르면 새 카드. */
	public synchronized Result chooseMode(String sessionId, String mode, long now) {
		Table t = tableOf(sessionId);
		if (t == null) {
			return new Result(false, "테이블에 앉은 뒤 고를 수 있어요");
		}
		if (!t.order.get(0).equals(sessionId)) {
			return new Result(false, "방장만 고를 수 있어요");
		}
		if (!MODE_BALANCE.equals(mode) && !MODE_TOPIC.equals(mode)) {
			return new Result(false, "balance 또는 topic 중에서 골라 주세요");
		}
		if (t.seated() < 2) {
			return new Result(false, "두 명 이상 앉으면 고를 수 있어요");
		}
		t.mode = mode;
		newCard(t, now);
		system(t, MODE_BALANCE.equals(mode) ? "⚖️ 밸런스 게임! " + BALANCE_VOTE_MS / 1000 + "초 안에 골라 주세요"
				: "🎁 대화 주제가 도착했어요");
		return new Result(true, null);
	}

	/** 테이블 채팅. 앉아 있지 않으면 false */
	public synchronized boolean chat(String sessionId, long userId, String nickname, String avatar, String text,
			long now) {
		Table t = tableOf(sessionId);
		if (t == null) {
			return false;
		}
		t.msgs++;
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

	/** 밸런스 게임 투표 (마감 전까지만, 다시 보내면 바뀜) */
	public synchronized void vote(String sessionId, int choice, long now) {
		Table t = tableOf(sessionId);
		if (t == null || t.topic == null || !MODE_BALANCE.equals(t.mode) || t.closed || now >= t.deadline
				|| (choice != 0 && choice != 1)) {
			return;
		}
		t.votes.put(sessionId, choice);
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

	/** zone_state 에 넣는 테이블별 방장 userId: {"1": 12, "2": null, ...} */
	public synchronized Map<String, Long> hosts(int room) {
		Map<String, Long> all = new LinkedHashMap<>();
		for (int id = 1; id <= TABLE_COUNT; id++) {
			Seat h = table(room, id).host();
			all.put(String.valueOf(id), h == null ? null : h.userId());
		}
		return all;
	}

	/** 밸런스 게임 투표 마감 */
	@Scheduled(fixedDelay = 1_000)
	public void closeExpiredVotes() {
		tick(System.currentTimeMillis());
	}

	synchronized void tick(long now) {
		for (Map<Integer, Table> tables : byRoom.values()) {
			for (Table t : tables.values()) {
				if (t.topic != null && MODE_BALANCE.equals(t.mode) && !t.closed && now >= t.deadline) {
					t.closed = true;
					sendTopic(t, t.sessionIds());
					int[] v = countVotes(t);
					system(t, "⏰ 투표 끝! " + t.topic.options().get(0) + " " + v[0] + "표 · " + t.topic.options().get(1)
							+ " " + v[1] + "표");
				}
			}
		}
	}

	/** 테스트용 */
	synchronized Topic topicOf(int room, int tableId) {
		return table(room, tableId).topic;
	}

	/** 테스트용 */
	synchronized boolean closedOf(int room, int tableId) {
		return table(room, tableId).closed;
	}

	/** 테스트용 */
	synchronized int[] votesOf(int room, int tableId) {
		return countVotes(table(room, tableId));
	}

	// ---- 내부 ----

	private void newCard(Table t, long now) {
		boolean balance = MODE_BALANCE.equals(t.mode);
		t.topic = deck.pick(balance, TopicDeck.depthFor(t.msgs), t.used, ThreadLocalRandom.current());
		t.votes.clear();
		t.closed = false;
		t.deadline = balance ? now + BALANCE_VOTE_MS : 0;
		t.changedAt = now;
		sendTopic(t, t.sessionIds());
	}

	private void resetCard(Table t) {
		t.mode = null;
		t.topic = null;
		t.votes.clear();
		t.closed = false;
		t.deadline = 0;
	}

	private static int[] countVotes(Table t) {
		int[] votes = new int[2];
		t.votes.values().forEach(v -> votes[v]++);
		return votes;
	}

	private void sendTopic(Table t, List<String> to) {
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "table_topic");
		payload.put("table", t.id);
		payload.put("mode", t.mode);
		payload.put("topic", t.topic);
		payload.put("votes", countVotes(t));
		payload.put("deadline", t.deadline == 0 ? null : t.deadline);
		payload.put("closed", t.closed);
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
		Seat host = t.host();
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "table_state");
		payload.put("table", t.id);
		payload.put("seats", seatsView(t));
		payload.put("host", host == null ? null : host.userId());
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
