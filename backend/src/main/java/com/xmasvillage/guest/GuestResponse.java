package com.xmasvillage.guest;

import java.util.List;

public record GuestResponse(Long userId, String token, String nickname, String avatar, String acc, List<String> tags,
		String bio) {

	static GuestResponse from(Guest g) {
		return new GuestResponse(g.getId(), g.getToken(), g.getNickname(), g.getAvatar(), g.getAcc(), g.getTags(),
				g.getBio());
	}
}
