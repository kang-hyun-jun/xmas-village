package com.xmasvillage.ws;

import java.io.IOException;
import java.util.Collection;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

/** 열려 있는 WebSocket 세션 목록과 JSON 전송. 세션은 동시 전송에 안전하게 감싼 것을 넣는다. */
@Component
public class SessionRegistry {

	private static final Logger log = LoggerFactory.getLogger(SessionRegistry.class);

	private final ObjectMapper objectMapper;
	private final Map<String, WebSocketSession> sessions = new ConcurrentHashMap<>();
	/** guestId -> sessionId (한 게스트는 세션 하나만) */
	private final Map<Long, String> sessionByGuest = new ConcurrentHashMap<>();

	public SessionRegistry(ObjectMapper objectMapper) {
		this.objectMapper = objectMapper;
	}

	/** 등록하고, 같은 게스트의 이전 세션이 있으면 그 세션을 돌려준다. */
	public WebSocketSession register(long guestId, WebSocketSession session) {
		sessions.put(session.getId(), session);
		String oldId = sessionByGuest.put(guestId, session.getId());
		return oldId == null ? null : sessions.get(oldId);
	}

	public void unregister(long guestId, String sessionId) {
		sessions.remove(sessionId);
		sessionByGuest.remove(guestId, sessionId);
	}

	/** 게스트의 현재 세션 id (접속 중이 아니면 null) */
	public String sessionIdOf(long guestId) {
		return sessionByGuest.get(guestId);
	}

	/** 접속 중인 사람 수 */
	public int count() {
		return sessionByGuest.size();
	}

	public void send(String sessionId, Object payload) {
		WebSocketSession s = sessions.get(sessionId);
		if (s != null) {
			sendRaw(s, toJson(payload));
		}
	}

	public void sendTo(Collection<String> sessionIds, Object payload) {
		String json = toJson(payload);
		for (String id : sessionIds) {
			WebSocketSession s = sessions.get(id);
			if (s != null) {
				sendRaw(s, json);
			}
		}
	}

	public void broadcastAll(Object payload) {
		String json = toJson(payload);
		sessions.values().forEach(s -> sendRaw(s, json));
	}

	private void sendRaw(WebSocketSession s, String json) {
		if (!s.isOpen()) {
			return;
		}
		try {
			s.sendMessage(new TextMessage(json));
		} catch (IOException | IllegalStateException e) {
			log.debug("send failed for session {}: {}", s.getId(), e.getMessage());
		}
	}

	private String toJson(Object payload) {
		try {
			return objectMapper.writeValueAsString(payload);
		} catch (JsonProcessingException e) {
			throw new IllegalStateException(e);
		}
	}
}
