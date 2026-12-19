package com.xmasvillage.ws;

/** WebSocket 세션 attribute 에 넣어 두는 접속자 정보 */
public record GuestPrincipal(long userId, String nickname, String avatar, String acc, java.util.List<String> tags,
		String bio) {

	/** 프로필 공개용 (목록, 대화 신청) */
	public java.util.Map<String, Object> profile() {
		return java.util.Map.of("userId", userId, "nickname", nickname, "avatar", avatar, "acc", acc, "tags", tags,
				"bio", bio);
	}


	public static final String ATTR = "guest";
}
