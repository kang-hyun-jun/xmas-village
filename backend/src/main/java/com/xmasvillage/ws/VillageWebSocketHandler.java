package com.xmasvillage.ws;

import java.io.IOException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.xmasvillage.cafe.CafeTables;
import com.xmasvillage.common.BannedWordFilter;
import com.xmasvillage.common.Texts;
import com.xmasvillage.guest.NicknameRegistry;
import com.xmasvillage.snow.SnowField;
import com.xmasvillage.zone.RoomManager;
import com.xmasvillage.zone.RoomState;
import com.xmasvillage.zone.RoomUser;
import com.xmasvillage.talk.TagTopics;
import com.xmasvillage.talk.TalkMatcher;

/**
 * 클라이언트 → 서버: join_zone, leave_zone, move, chat, emote, trick, dj_channel, time,
 * table_sit, table_leave, table_chat, table_mode, table_vote, snow_roll, snowman_make, snowman_hit, snow_throw, snow_hit
 * 서버 → 클라이언트: welcome, online, zone_state, player_moved, player_emote, player_trick, player_updated, chat, time,
 * table_sit_result, table_mode_result, table_state, table_chat, table_topic,
 * player_rolling, snowman_added, snowman_state, snowman_removed, snow_thrown, player_hit,
 * ornament_added(OrnamentController 에서), error
 * 자세한 형식은 docs/api.md
 */
@Component
public class VillageWebSocketHandler extends TextWebSocketHandler {

	private static final int CHAT_MAX = 80;
	private static final double DEFAULT_COORD = 100;
	private static final Set<String> DIRS = Set.of("down", "up", "left", "right");
	private static final Set<String> EMOTES = Set.of("sparkle", "steam", "note", "sleep", "heart", "wow");
	private static final Set<String> TRICKS = Set.of("jump", "spin", "airplane", "stretch", "swan");
	private static final String RINK = "rink";
	private static final CloseStatus REPLACED = new CloseStatus(4000, "replaced by new connection");

	private final ObjectMapper objectMapper;
	private final SessionRegistry sessions;
	private final RoomManager rooms;
	private final NicknameRegistry nicknames;
	private final BannedWordFilter bannedWordFilter;
	private final CafeTables tables;
	private final SnowField snow;
	private final TalkMatcher talk;
	private final TagTopics tagTopics;
	private final Map<String, PlayerState> players = new ConcurrentHashMap<>();
	/** sessionId -> 접속자 (플레이어 목록용) */
	private final Map<String, GuestPrincipal> online = new ConcurrentHashMap<>();
	/** 집 번호 -> 마지막 주제 시각 (연타 방지) */
	private final Map<Integer, Long> houseTopicAt = new ConcurrentHashMap<>();

	public VillageWebSocketHandler(ObjectMapper objectMapper, SessionRegistry sessions, RoomManager rooms,
			NicknameRegistry nicknames, BannedWordFilter bannedWordFilter, CafeTables tables, SnowField snow,
			TalkMatcher talk, TagTopics tagTopics) {
		this.talk = talk;
		this.tagTopics = tagTopics;
		this.tables = tables;
		this.snow = snow;
		this.objectMapper = objectMapper;
		this.sessions = sessions;
		this.rooms = rooms;
		this.nicknames = nicknames;
		this.bannedWordFilter = bannedWordFilter;
	}

	@Override
	public void afterConnectionEstablished(WebSocketSession session) throws IOException {
		GuestPrincipal guest = principal(session);
		nicknames.connected(guest.nickname());
		players.put(session.getId(), new PlayerState());
		online.put(session.getId(), guest);
		WebSocketSession safe = new ConcurrentWebSocketSessionDecorator(session, 5_000, 256 * 1024);
		WebSocketSession previous = sessions.register(guest.userId(), safe);
		if (previous != null && previous.isOpen()) {
			// 같은 사용자가 새로 접속하면 이전 연결을 닫는다 (한 사람은 한 방에만)
			previous.close(REPLACED);
		}
		Map<String, Object> welcome = new LinkedHashMap<>();
		welcome.put("type", "welcome");
		welcome.put("userId", guest.userId());
		welcome.put("nickname", guest.nickname());
		welcome.put("serverTime", System.currentTimeMillis());
		welcome.put("online", sessions.count());
		sessions.send(session.getId(), welcome);
		broadcastOnline();
	}

	@Override
	protected void handleTextMessage(WebSocketSession session, TextMessage message) {
		JsonNode node;
		try {
			node = objectMapper.readTree(message.getPayload());
		} catch (IOException e) {
			sendError(session, "INVALID_MESSAGE", "JSON 형식이 아닙니다.");
			return;
		}
		String type = node.path("type").asText("");
		switch (type) {
			case "join_zone" -> joinZone(session, node);
			case "leave_zone" -> leaveZone(session);
			case "move" -> move(session, node);
			case "chat" -> chat(session, node.path("text").asText(null));
			case "emote" -> emote(session, node.path("emote").asText(""));
			case "dj_channel" -> djChannel(session, node.path("channel"));
			case "table_sit" -> tableSit(session, node);
			case "table_leave" -> tables.leave(session.getId(), principal(session).nickname(), System.currentTimeMillis());
			case "table_chat" -> tableChat(session, node.path("text").asText(null));
			case "trick" -> trick(session, node.path("trick").asText(""));
			case "table_mode" -> {
				CafeTables.Result r = tables.chooseMode(session.getId(), node.path("mode").asText(""),
						System.currentTimeMillis());
				Map<String, Object> payload = new LinkedHashMap<>();
				payload.put("type", "table_mode_result");
				payload.put("ok", r.ok());
				payload.put("error", r.error());
				sessions.send(session.getId(), payload);
			}
			case "table_vote" -> {
				if (node.path("choice").isInt()) {
					tables.vote(session.getId(), node.path("choice").asInt(), System.currentTimeMillis());
				}
			}
			case "snow_roll" -> snowRoll(session, node.path("size"));
			case "snowman_make" -> snowmanMake(session, node);
			case "snowman_hit" -> snowmanHit(session, node.path("id"));
			case "snow_throw" -> snowThrow(session, node);
			case "snow_hit" -> snowHit(session, node.path("target"));
			case "players" -> playerList(session);
			case "talk_request" -> talkRequest(session, node.path("to"));
			case "talk_respond" -> talkRespond(session, node.path("requestId"), node.path("accept").asBoolean(false));
			case "house_topic" -> houseTopic(session, node.path("tag").asText(""));
			case "time" -> sessions.send(session.getId(), Map.of("type", "time", "serverTime", System.currentTimeMillis()));
			default -> sendError(session, "INVALID_MESSAGE", "알 수 없는 type 입니다: " + type);
		}
	}

	@Override
	public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
		GuestPrincipal guest = principal(session);
		tables.leave(session.getId(), guest.nickname(), System.currentTimeMillis());
		RoomState left = rooms.leave(session.getId());
		broadcastState(left);
		systemChat(left, guest.nickname() + "님이 나갔어요");
		players.remove(session.getId());
		online.remove(session.getId());
		// 새 연결로 교체된 경우가 아니면 대화 연결도 끝
		if (session.getId().equals(sessions.sessionIdOf(guest.userId()))) {
			Long partner = talk.disconnect(guest.userId());
			if (partner != null) {
				sendToUser(partner, Map.of("type", "talk_ended", "userId", guest.userId(), "nickname", guest.nickname()));
			}
		}
		sessions.unregister(guest.userId(), session.getId());
		nicknames.disconnected(guest.nickname());
		broadcastOnline();
	}

	private void joinZone(WebSocketSession session, JsonNode node) {
		String zone = node.path("zone").asText(null);
		if (!rooms.isValidZone(zone)) {
			sendError(session, "INVALID_ZONE", "없는 구역입니다: " + zone);
			return;
		}
		GuestPrincipal g = principal(session);
		if (TalkMatcher.ZONE.equals(zone) && talk.houseOf(g.userId()) == null) {
			sendError(session, "NOT_MATCHED", "대화 신청이 수락되어야 집에 들어갈 수 있어요");
			return;
		}
		PlayerState me = players.get(session.getId());
		RoomState before = rooms.currentRoom(session.getId());
		boolean moving = before == null || !before.zone().equals(zone);
		if (moving) {
			tables.leave(session.getId(), g.nickname(), System.currentTimeMillis());
			me.enterZone(zone, coord(node.path("x")), coord(node.path("y")));
		}
		RoomUser user = new RoomUser(session.getId(), g.userId(), g.nickname(), g.avatar(), g.acc());
		RoomManager.JoinResult result;
		if (TalkMatcher.ZONE.equals(zone)) {
			Integer house = talk.houseOf(g.userId());
			if (house == null) {
				sendError(session, "NOT_MATCHED", "대화 신청이 수락되어야 집에 들어갈 수 있어요");
				return;
			}
			result = rooms.joinRoom(zone, house, user);
		} else {
			result = rooms.join(zone, user);
		}
		broadcastState(result.left());
		systemChat(result.left(), g.nickname() + "님이 나갔어요");
		broadcastState(result.joined());
		if (moving) {
			systemChat(result.joined(), g.nickname() + "님이 들어왔어요");
		}
		if (TalkMatcher.ZONE.equals(zone)) {
			talk.enteredHouse(g.userId(), result.joined().room());
		}
		afterLeftHouse(g, result.left());
	}

	/** 둘 다 들어갔던 집에서 한 명이 나오면 대화 끝: 두 사람 모두에게 talk_ended (reason finished) */
	private void afterLeftHouse(GuestPrincipal g, RoomState left) {
		if (left == null || !TalkMatcher.ZONE.equals(left.zone())) {
			return;
		}
		Long partner = talk.leftHouse(g.userId(), left.room());
		if (partner == null) {
			return;
		}
		GuestPrincipal p = onlineUser(partner);
		sendToUser(partner, Map.of("type", "talk_ended", "userId", g.userId(), "nickname", g.nickname(), "reason", "finished"));
		sendToUser(g.userId(), Map.of("type", "talk_ended", "userId", partner, "nickname", p == null ? "" : p.nickname(),
				"reason", "finished"));
	}

	private void leaveZone(WebSocketSession session) {
		tables.leave(session.getId(), principal(session).nickname(), System.currentTimeMillis());
		RoomState left = rooms.leave(session.getId());
		broadcastState(left);
		systemChat(left, principal(session).nickname() + "님이 나갔어요");
		afterLeftHouse(principal(session), left);
	}

	private void move(WebSocketSession session, JsonNode node) {
		RoomState room = rooms.currentRoom(session.getId());
		if (room == null || !node.path("x").isNumber() || !node.path("y").isNumber()) {
			return; // 이동은 자주 오므로 에러 응답 없이 무시
		}
		String dir = node.path("dir").asText(null);
		PlayerState me = players.get(session.getId());
		me.update(node.path("x").asDouble(), node.path("y").asDouble(), DIRS.contains(dir) ? dir : null,
				node.path("moving").asBoolean(false), node.path("sit").asBoolean(false));
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "player_moved");
		payload.putAll(me.motion(principal(session).userId()));
		sessions.sendTo(others(room, session), payload);
	}

	private void chat(WebSocketSession session, String rawText) {
		RoomState room = rooms.currentRoom(session.getId());
		if (room == null) {
			sendError(session, "NOT_IN_ZONE", "구역에 들어간 뒤 채팅할 수 있습니다.");
			return;
		}
		String text = validateChat(session, rawText);
		if (text == null) {
			return;
		}
		GuestPrincipal g = principal(session);
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "chat");
		payload.put("userId", g.userId());
		payload.put("nickname", g.nickname());
		payload.put("avatar", g.avatar());
		payload.put("text", text);
		payload.put("system", false);
		payload.put("sentAt", Instant.now());
		sessions.sendTo(room.sessionIds(), payload);
	}

	private void emote(WebSocketSession session, String emote) {
		RoomState room = rooms.currentRoom(session.getId());
		if (room == null || !EMOTES.contains(emote)
				|| !players.get(session.getId()).emoteLimiter.tryAcquire(System.currentTimeMillis())) {
			return; // 감정표현은 조용히 무시
		}
		sessions.sendTo(others(room, session),
				Map.of("type", "player_emote", "userId", principal(session).userId(), "emote", emote));
	}

	/** 아이스링크 기술: 같은 링크 방의 다른 사람에게 그대로 전달 (감정표현과 같은 속도 제한) */
	private void trick(WebSocketSession session, String trick) {
		RoomState room = rooms.currentRoom(session.getId());
		if (room == null || !RINK.equals(room.zone()) || !TRICKS.contains(trick)
				|| !players.get(session.getId()).emoteLimiter.tryAcquire(System.currentTimeMillis())) {
			return; // 조용히 무시
		}
		sessions.sendTo(others(room, session),
				Map.of("type", "player_trick", "userId", principal(session).userId(), "trick", trick));
	}

	/** town 방이면 그 방, 아니면 null */
	private RoomState townRoom(WebSocketSession session) {
		RoomState room = rooms.currentRoom(session.getId());
		return room != null && SnowField.ZONE.equals(room.zone()) ? room : null;
	}

	/** 눈 굴리는 중 (size 0 = 멈춤): 같은 방 다른 사람에게 */
	private void snowRoll(WebSocketSession session, JsonNode sizeNode) {
		RoomState room = townRoom(session);
		if (room == null || !sizeNode.isNumber()) {
			return;
		}
		double size = Math.min(10, Math.max(0, sizeNode.asDouble()));
		if (size > 0 && !players.get(session.getId()).rollLimiter.tryAcquire(System.currentTimeMillis())) {
			return; // 멈춤(0)은 항상 전달해서 남의 화면에 공이 남지 않게
		}
		sessions.sendTo(others(room, session),
				Map.of("type", "player_rolling", "userId", principal(session).userId(), "size", size));
	}

	private void snowmanMake(WebSocketSession session, JsonNode node) {
		RoomState room = townRoom(session);
		if (room == null || !node.path("x").isNumber() || !node.path("y").isNumber()
				|| !players.get(session.getId()).snowmanLimiter.tryAcquire(System.currentTimeMillis())) {
			return;
		}
		SnowField.Snowman s = snow.make(room.room(), node.path("x").asDouble(), node.path("y").asDouble(),
				System.currentTimeMillis());
		if (s == null) {
			sendError(session, "TOO_MANY_SNOWMEN", "마을에 눈사람이 너무 많아요. 하나 부숴 주세요.");
			return;
		}
		sessions.sendTo(room.sessionIds(),
				Map.of("type", "snowman_added", "userId", principal(session).userId(), "snowman", s.view()));
	}

	private void snowmanHit(WebSocketSession session, JsonNode idNode) {
		RoomState room = townRoom(session);
		if (room == null || !idNode.canConvertToLong()
				|| !players.get(session.getId()).snowmanHitLimiter.tryAcquire(System.currentTimeMillis())) {
			return;
		}
		SnowField.Hit h = snow.hit(room.room(), idNode.asLong());
		if (h == null) {
			return;
		}
		sessions.sendTo(room.sessionIds(), h.broken()
				? Map.of("type", "snowman_removed", "id", h.id(), "reason", "broken")
				: Map.of("type", "snowman_state", "id", h.id(), "hits", h.hits()));
	}

	private void snowThrow(WebSocketSession session, JsonNode node) {
		RoomState room = townRoom(session);
		if (room == null || !node.path("x").isNumber() || !node.path("y").isNumber()
				|| !node.path("tx").isNumber() || !node.path("ty").isNumber()
				|| !players.get(session.getId()).throwLimiter.tryAcquire(System.currentTimeMillis())) {
			return;
		}
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "snow_thrown");
		payload.put("userId", principal(session).userId());
		payload.put("x", node.path("x").asDouble());
		payload.put("y", node.path("y").asDouble());
		payload.put("tx", node.path("tx").asDouble());
		payload.put("ty", node.path("ty").asDouble());
		sessions.sendTo(others(room, session), payload);
	}

	private void snowHit(WebSocketSession session, JsonNode targetNode) {
		RoomState room = townRoom(session);
		if (room == null || !targetNode.canConvertToLong()) {
			return;
		}
		long target = targetNode.asLong();
		long me = principal(session).userId();
		if (target == me || room.users().stream().noneMatch(u -> u.userId() == target)
				|| !players.get(session.getId()).snowHitLimiter.tryAcquire(System.currentTimeMillis())) {
			return;
		}
		sessions.sendTo(room.sessionIds(), Map.of("type", "player_hit", "userId", target, "by", me));
	}

	private void djChannel(WebSocketSession session, JsonNode channelNode) {
		RoomState room = rooms.currentRoom(session.getId());
		if (room == null || !"dj".equals(room.zone()) || !channelNode.isNumber()) {
			return;
		}
		int channel = (int) Math.round(Math.min(3, Math.max(0, channelNode.asDouble())));
		players.get(session.getId()).setChannel(channel);
		sessions.sendTo(room.sessionIds(),
				Map.of("type", "player_updated", "userId", principal(session).userId(), "channel", channel));
	}

	private void tableSit(WebSocketSession session, JsonNode node) {
		RoomState room = rooms.currentRoom(session.getId());
		int table = node.path("table").asInt(-1);
		CafeTables.SitResult r;
		if (room == null || !CafeTables.ZONE.equals(room.zone())) {
			r = new CafeTables.SitResult(false, table, -1, "카페 안에서만 앉을 수 있어요");
		} else {
			GuestPrincipal g = principal(session);
			Integer seat = node.path("seat").isInt() ? node.path("seat").asInt() : null;
			r = tables.sit(room.room(), new RoomUser(session.getId(), g.userId(), g.nickname(), g.avatar(), g.acc()),
					table, seat, System.currentTimeMillis());
		}
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "table_sit_result");
		payload.put("ok", r.ok());
		payload.put("table", r.table());
		payload.put("seat", r.ok() ? r.seat() : null);
		payload.put("error", r.error());
		sessions.send(session.getId(), payload);
	}

	private void tableChat(WebSocketSession session, String rawText) {
		String text = validateChat(session, rawText);
		if (text == null) {
			return;
		}
		GuestPrincipal g = principal(session);
		if (!tables.chat(session.getId(), g.userId(), g.nickname(), g.avatar(), text, System.currentTimeMillis())) {
			sendError(session, "NOT_AT_TABLE", "테이블에 앉은 뒤 테이블 채팅을 할 수 있습니다.");
		}
	}

	/** 채팅 공통 검사. 통과하면 다듬은 글, 아니면 null (에러는 이미 보냄) */
	private String validateChat(WebSocketSession session, String rawText) {
		String text = rawText == null ? "" : rawText.strip();
		if (text.isEmpty()) {
			return null;
		}
		if (Texts.length(text) > CHAT_MAX) {
			sendError(session, "CHAT_TOO_LONG", "채팅은 80자까지 보낼 수 있습니다.");
			return null;
		}
		if (bannedWordFilter.containsBannedWord(text)) {
			sendError(session, "BANNED_WORD", "사용할 수 없는 단어가 포함되어 있습니다.");
			return null;
		}
		if (!players.get(session.getId()).chatLimiter.tryAcquire(System.currentTimeMillis())) {
			sendError(session, "CHAT_TOO_FAST", "잠시 후 다시 보내주세요.");
			return null;
		}
		return text;
	}

	// ---- 프로필 목록, 1:1 대화 신청, 둘만의 집 ----

	private void sendToUser(long userId, Object payload) {
		String sid = sessions.sessionIdOf(userId);
		if (sid != null) {
			sessions.send(sid, payload);
		}
	}

	private GuestPrincipal onlineUser(long userId) {
		String sid = sessions.sessionIdOf(userId);
		return sid == null ? null : online.get(sid);
	}

	/** 접속 중인 다른 사람들의 프로필과 지금 있는 곳 */
	private void playerList(WebSocketSession session) {
		long me = principal(session).userId();
		List<Map<String, Object>> list = new java.util.ArrayList<>();
		online.forEach((sid, g) -> {
			if (g.userId() == me || !sid.equals(sessions.sessionIdOf(g.userId()))) {
				return;
			}
			Map<String, Object> p = new LinkedHashMap<>(g.profile());
			RoomState room = rooms.currentRoom(sid);
			p.put("zone", room == null ? null : room.zone());
			list.add(p);
		});
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "players_result");
		payload.put("players", list);
		payload.put("partner", talk.partnerOf(me));
		sessions.send(session.getId(), payload);
	}

	private void talkRequest(WebSocketSession session, JsonNode toNode) {
		GuestPrincipal g = principal(session);
		GuestPrincipal target = toNode.canConvertToLong() ? onlineUser(toNode.asLong()) : null;
		TalkMatcher.RequestResult r = target == null
				? new TalkMatcher.RequestResult(false, "지금 접속해 있지 않은 사람이에요", null)
				: talk.request(g.userId(), target.userId(), System.currentTimeMillis());
		Map<String, Object> result = new LinkedHashMap<>();
		result.put("type", "talk_request_result");
		result.put("ok", r.ok());
		result.put("error", r.error());
		result.put("requestId", r.ok() ? r.request().id() : null);
		result.put("to", toNode.canConvertToLong() ? toNode.asLong() : null);
		sessions.send(session.getId(), result);
		if (r.ok()) {
			Map<String, Object> ask = new LinkedHashMap<>();
			ask.put("type", "talk_request");
			ask.put("requestId", r.request().id());
			ask.put("from", g.profile());
			ask.put("expiresAt", r.request().createdAt() + TalkMatcher.REQUEST_TTL_MS);
			sendToUser(target.userId(), ask);
		}
	}

	private void talkRespond(WebSocketSession session, JsonNode idNode, boolean accept) {
		GuestPrincipal g = principal(session);
		TalkMatcher.Response r = idNode.canConvertToLong()
				? talk.respond(g.userId(), idNode.asLong(), accept, System.currentTimeMillis())
				: new TalkMatcher.Response(TalkMatcher.Status.GONE, null, 0, List.of());
		Map<String, Object> result = new LinkedHashMap<>();
		result.put("type", "talk_respond_result");
		result.put("ok", r.status() != TalkMatcher.Status.GONE);
		result.put("error", r.status() == TalkMatcher.Status.GONE ? "신청이 만료됐거나 취소됐어요" : null);
		sessions.send(session.getId(), result);
		if (r.status() == TalkMatcher.Status.DECLINED) {
			sendToUser(r.request().from(), Map.of("type", "talk_declined", "userId", g.userId(), "nickname", g.nickname()));
			return;
		}
		if (r.status() != TalkMatcher.Status.MATCHED) {
			return;
		}
		for (long[] e : r.ended()) {
			GuestPrincipal lost = onlineUser(e[1]);
			sendToUser(e[0], Map.of("type", "talk_ended", "userId", e[1], "nickname", lost == null ? "" : lost.nickname()));
		}
		GuestPrincipal from = onlineUser(r.request().from());
		if (from == null) {
			talk.disconnect(r.request().from());
			sessions.send(session.getId(), Map.of("type", "talk_ended", "userId", r.request().from(), "nickname", ""));
			return;
		}
		sendToUser(from.userId(), Map.of("type", "talk_matched", "house", r.house(), "partner", g.profile()));
		sendToUser(g.userId(), Map.of("type", "talk_matched", "house", r.house(), "partner", from.profile()));
	}

	/** 집 안에서 태그 버튼: 그 태그의 질문을 두 사람에게. tag 가 비면 두 사람 태그 중에서 아무거나 */
	private void houseTopic(WebSocketSession session, String tag) {
		RoomState room = rooms.currentRoom(session.getId());
		GuestPrincipal g = principal(session);
		if (room == null || !TalkMatcher.ZONE.equals(room.zone())) {
			sendError(session, "NOT_IN_HOUSE", "집 안에서만 주제를 받을 수 있어요");
			return;
		}
		long now = System.currentTimeMillis();
		Long last = houseTopicAt.get(room.room());
		if (last != null && now - last < 2_000) {
			return; // 연타는 조용히 무시
		}
		java.util.Random random = new java.util.Random();
		String pickTag = tag;
		if (pickTag.isBlank()) {
			java.util.Set<String> pool = new java.util.LinkedHashSet<>(g.tags());
			Long partner = talk.partnerOf(g.userId());
			GuestPrincipal p = partner == null ? null : onlineUser(partner);
			if (p != null) {
				pool.addAll(p.tags());
			}
			List<String> candidates = (pool.isEmpty() ? com.xmasvillage.guest.Profiles.TAGS : List.copyOf(pool));
			pickTag = candidates.get(random.nextInt(candidates.size()));
		}
		if (!tagTopics.has(pickTag)) {
			sendError(session, "TAG_INVALID", "없는 태그예요: " + pickTag);
			return;
		}
		houseTopicAt.put(room.room(), now);
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "house_topic");
		payload.put("tag", pickTag);
		payload.put("text", tagTopics.pick(room.room(), pickTag, random));
		payload.put("userId", g.userId());
		payload.put("nickname", g.nickname());
		sessions.sendTo(room.sessionIds(), payload);
	}

	/** 방에 남은 사람들에게 zone_state 전송 */
	private void broadcastState(RoomState state) {
		if (state == null || state.users().isEmpty()) {
			return;
		}
		List<Map<String, Object>> users = state.users().stream()
				.map(u -> {
					PlayerState p = players.get(u.sessionId());
					Map<String, Object> view = new LinkedHashMap<>(p == null
							? Map.<String, Object>of("userId", u.userId(), "nickname", u.nickname())
							: p.view(u));
					GuestPrincipal who = online.get(u.sessionId());
					view.put("tags", who == null ? List.of() : who.tags());
					return view;
				})
				.toList();
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "zone_state");
		payload.put("zone", state.zone());
		payload.put("room", state.room());
		payload.put("capacity", state.capacity());
		payload.put("count", users.size());
		payload.put("users", users);
		if (CafeTables.ZONE.equals(state.zone())) {
			payload.put("tables", tables.snapshot(state.room()));
			payload.put("tableHosts", tables.hosts(state.room()));
		}
		if (SnowField.ZONE.equals(state.zone())) {
			payload.put("snowmen", snow.snapshot(state.room()));
		}
		sessions.sendTo(state.sessionIds(), payload);
	}

	/** 입장/퇴장 안내 (저장하지 않음) */
	private void systemChat(RoomState state, String text) {
		if (state == null || state.users().isEmpty()) {
			return;
		}
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "chat");
		payload.put("system", true);
		payload.put("text", text);
		payload.put("sentAt", Instant.now());
		sessions.sendTo(state.sessionIds(), payload);
	}

	private void broadcastOnline() {
		sessions.broadcastAll(Map.of("type", "online", "count", sessions.count()));
	}

	private static List<String> others(RoomState room, WebSocketSession session) {
		return room.sessionIds().stream().filter(id -> !id.equals(session.getId())).toList();
	}

	private static double coord(JsonNode n) {
		return n.isNumber() ? n.asDouble() : DEFAULT_COORD;
	}

	private void sendError(WebSocketSession session, String code, String message) {
		sessions.send(session.getId(), Map.of("type", "error", "code", code, "message", message));
	}

	private static GuestPrincipal principal(WebSocketSession session) {
		return (GuestPrincipal) session.getAttributes().get(GuestPrincipal.ATTR);
	}
}
