package com.xmasvillage.ws;

/** WebSocket 세션 attribute 에 넣어 두는 접속자 정보 */
public record GuestPrincipal(long userId, String nickname, String avatar, String acc) {

	public static final String ATTR = "guest";
}
