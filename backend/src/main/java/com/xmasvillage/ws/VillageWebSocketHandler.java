package com.xmasvillage.ws;

import java.io.IOException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.xmasvillage.common.BannedWordFilter;
import com.xmasvillage.common.Texts;
import com.xmasvillage.guest.NicknameRegistry;
import com.xmasvillage.zone.RoomManager;
import com.xmasvillage.zone.RoomState;
import com.xmasvillage.zone.RoomUser;

/**
 * 클라이언트 → 서버: join_zone, leave_zone, chat
 * 서버 → 클라이언트: zone_state, chat, ornament_added(OrnamentController 에서), error
 */
@Component
public class VillageWebSocketHandler extends TextWebSocketHandler {

	private static final int CHAT_MAX = 80;
	private static final CloseStatus REPLACED = new CloseStatus(4000, "replaced by new connection");

	private final ObjectMapper objectMapper;
	private final SessionRegistry sessions;
	private final RoomManager rooms;
	private final NicknameRegistry nicknames;
	private final ChatRateLimiter rateLimiter;
	private final BannedWordFilter bannedWordFilter;

	public VillageWebSocketHandler(ObjectMapper objectMapper, SessionRegistry sessions, RoomManager rooms,
			NicknameRegistry nicknames, ChatRateLimiter rateLimiter, BannedWordFilter bannedWordFilter) {
		this.objectMapper = objectMapper;
		this.sessions = sessions;
		this.rooms = rooms;
		this.nicknames = nicknames;
		this.rateLimiter = rateLimiter;
		this.bannedWordFilter = bannedWordFilter;
	}

	@Override
	public void afterConnectionEstablished(WebSocketSession session) throws IOException {
		GuestPrincipal guest = principal(session);
		nicknames.connected(guest.nickname());
		WebSocketSession safe = new ConcurrentWebSocketSessionDecorator(session, 5_000, 256 * 1024);
		WebSocketSession previous = sessions.register(guest.userId(), safe);
		if (previous != null && previous.isOpen()) {
			// 같은 사용자가 새로 접속하면 이전 연결을 닫는다 (한 사람은 한 방에만)
			previous.close(REPLACED);
		}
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
			case "join_zone" -> joinZone(session, node.path("zone").asText(null));
			case "leave_zone" -> leaveZone(session);
			case "chat" -> chat(session, node.path("text").asText(null));
			default -> sendError(session, "INVALID_MESSAGE", "알 수 없는 type 입니다: " + type);
		}
	}

	@Override
	public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
		GuestPrincipal guest = principal(session);
		broadcastState(rooms.leave(session.getId()));
		rateLimiter.remove(session.getId());
		sessions.unregister(guest.userId(), session.getId());
		nicknames.disconnected(guest.nickname());
	}

	private void joinZone(WebSocketSession session, String zone) {
		if (!rooms.isValidZone(zone)) {
			sendError(session, "INVALID_ZONE", "없는 구역입니다: " + zone);
			return;
		}
		GuestPrincipal g = principal(session);
		RoomManager.JoinResult result = rooms.join(zone,
				new RoomUser(session.getId(), g.userId(), g.nickname(), g.avatar()));
		broadcastState(result.left());
		broadcastState(result.joined());
	}

	private void leaveZone(WebSocketSession session) {
		broadcastState(rooms.leave(session.getId()));
	}

	private void chat(WebSocketSession session, String rawText) {
		RoomState room = rooms.currentRoom(session.getId());
		if (room == null) {
			sendError(session, "NOT_IN_ZONE", "구역에 들어간 뒤 채팅할 수 있습니다.");
			return;
		}
		String text = rawText == null ? "" : rawText.strip();
		if (text.isEmpty()) {
			return;
		}
		if (Texts.length(text) > CHAT_MAX) {
			sendError(session, "CHAT_TOO_LONG", "채팅은 80자까지 보낼 수 있습니다.");
			return;
		}
		if (bannedWordFilter.containsBannedWord(text)) {
			sendError(session, "BANNED_WORD", "사용할 수 없는 단어가 포함되어 있습니다.");
			return;
		}
		if (!rateLimiter.tryAcquire(session.getId(), System.currentTimeMillis())) {
			sendError(session, "CHAT_TOO_FAST", "잠시 후 다시 보내주세요.");
			return;
		}
		GuestPrincipal g = principal(session);
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "chat");
		payload.put("userId", g.userId());
		payload.put("nickname", g.nickname());
		payload.put("avatar", g.avatar());
		payload.put("text", text);
		payload.put("sentAt", Instant.now());
		sessions.sendTo(room.sessionIds(), payload);
	}

	/** 방에 남은 사람들에게 zone_state 전송 */
	private void broadcastState(RoomState state) {
		if (state == null || state.users().isEmpty()) {
			return;
		}
		List<Map<String, Object>> users = state.users().stream()
				.map(u -> Map.<String, Object>of("userId", u.userId(), "nickname", u.nickname(), "avatar", u.avatar()))
				.toList();
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "zone_state");
		payload.put("zone", state.zone());
		payload.put("room", state.room());
		payload.put("capacity", state.capacity());
		payload.put("count", users.size());
		payload.put("users", users);
		sessions.sendTo(state.sessionIds(), payload);
	}

	private void sendError(WebSocketSession session, String code, String message) {
		sessions.send(session.getId(), Map.of("type", "error", "code", code, "message", message));
	}

	private static GuestPrincipal principal(WebSocketSession session) {
		return (GuestPrincipal) session.getAttributes().get(GuestPrincipal.ATTR);
	}
}
