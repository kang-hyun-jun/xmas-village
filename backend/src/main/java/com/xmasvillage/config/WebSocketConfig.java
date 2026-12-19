package com.xmasvillage.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

import com.xmasvillage.ws.TokenHandshakeInterceptor;
import com.xmasvillage.ws.VillageWebSocketHandler;

/** 순수 WebSocket 엔드포인트 /ws?token=... CORS_ORIGINS 와 같은 origin 만 허용한다. */
@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

	private final CorsProperties corsProperties;
	private final VillageWebSocketHandler handler;
	private final TokenHandshakeInterceptor tokenInterceptor;

	public WebSocketConfig(CorsProperties corsProperties, VillageWebSocketHandler handler,
			TokenHandshakeInterceptor tokenInterceptor) {
		this.corsProperties = corsProperties;
		this.handler = handler;
		this.tokenInterceptor = tokenInterceptor;
	}

	@Override
	public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
		registry.addHandler(handler, "/ws")
				.addInterceptors(tokenInterceptor)
				.setAllowedOrigins(corsProperties.allowedOrigins().toArray(String[]::new));
	}
}
