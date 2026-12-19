package com.xmasvillage.guest;

/** avatar: 캐릭터 색, acc: 액세서리 (없으면 none) */
public record CreateGuestRequest(String nickname, String avatar, String acc) {
}
