package com.xmasvillage.ws;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;
import org.springframework.web.util.UriComponentsBuilder;

import com.xmasvillage.guest.GuestService;

/** /ws?token=... 의 토큰을 확인한다. 없거나 틀리면 401 로 연결 거부. */
@Component
public class TokenHandshakeInterceptor implements HandshakeInterceptor {

	private final GuestService guestService;

	public TokenHandshakeInterceptor(GuestService guestService) {
		this.guestService = guestService;
	}

	@Override
	public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler wsHandler,
			Map<String, Object> attributes) {
		String token = UriComponentsBuilder.fromUri(request.getURI()).build().getQueryParams().getFirst("token");
		return guestService.findByToken(token).map(g -> {
			attributes.put(GuestPrincipal.ATTR, new GuestPrincipal(g.getId(), g.getNickname(), g.getAvatar(), g.getAcc(),
					g.getTags(), g.getBio()));
			return true;
		}).orElseGet(() -> {
			response.setStatusCode(HttpStatus.UNAUTHORIZED);
			return false;
		});
	}

	@Override
	public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler wsHandler,
			Exception exception) {
	}
}
