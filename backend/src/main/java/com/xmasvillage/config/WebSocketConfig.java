package com.xmasvillage.config;

import java.io.IOException;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.handler.TextWebSocketHandler;

/**
 * 순수 WebSocket 엔드포인트 /ws. CORS_ORIGINS 와 같은 origin 만 허용한다.
 * 1단계에서는 연결만 받는 자리표시 핸들러. 2단계에서 실제 이벤트 핸들러로 교체한다.
 */
@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

	private final CorsProperties corsProperties;

	public WebSocketConfig(CorsProperties corsProperties) {
		this.corsProperties = corsProperties;
	}

	@Override
	public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
		registry.addHandler(new PlaceholderHandler(), "/ws")
				.setAllowedOrigins(corsProperties.allowedOrigins().toArray(String[]::new));
	}

	static class PlaceholderHandler extends TextWebSocketHandler {
		@Override
		public void afterConnectionEstablished(WebSocketSession session) throws IOException {
			session.close(CloseStatus.NOT_ACCEPTABLE.withReason("not implemented yet"));
		}
	}
}
