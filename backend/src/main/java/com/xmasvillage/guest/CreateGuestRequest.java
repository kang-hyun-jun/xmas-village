package com.xmasvillage.guest;

import java.util.List;

/** avatar: 캐릭터 색, acc: 액세서리 (없으면 none), tags: 프로필 태그 (Profiles.TAGS, 최대 5개), bio: 한 줄 소개 */
public record CreateGuestRequest(String nickname, String avatar, String acc, List<String> tags, String bio) {

	public CreateGuestRequest(String nickname, String avatar, String acc) {
		this(nickname, avatar, acc, null, null);
	}
}
