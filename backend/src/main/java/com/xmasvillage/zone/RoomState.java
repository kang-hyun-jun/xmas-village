package com.xmasvillage.zone;

import java.util.List;

/** 특정 시점의 방 상태 (잠금 밖에서 안전하게 쓰기 위한 복사본) */
public record RoomState(String zone, int room, int capacity, List<RoomUser> users) {

	public List<String> sessionIds() {
		return users.stream().map(RoomUser::sessionId).toList();
	}
}
