package com.xmasvillage.guest;

public record GuestResponse(Long userId, String token, String nickname, String avatar, String acc) {

	static GuestResponse from(Guest g) {
		return new GuestResponse(g.getId(), g.getToken(), g.getNickname(), g.getAvatar(), g.getAcc());
	}
}
