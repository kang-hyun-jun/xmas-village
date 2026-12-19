package com.xmasvillage;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

import com.xmasvillage.zone.RoomManager;
import com.xmasvillage.zone.RoomUser;
import com.xmasvillage.zone.ZoneProperties;

class RoomManagerTest {

	RoomManager manager = new RoomManager(new ZoneProperties(Map.of("cafe", 2, "town", 20, "house", 2)));

	RoomUser user(String id) {
		return new RoomUser(id, id.hashCode(), id, "blue", "none");
	}

	@Test
	void fillsRoomOneThenCreatesRoomTwo() {
		assertThat(manager.join("cafe", user("a")).joined().room()).isEqualTo(1);
		assertThat(manager.join("cafe", user("b")).joined().room()).isEqualTo(1);
		assertThat(manager.join("cafe", user("c")).joined().room()).isEqualTo(2);
	}

	@Test
	void freeSeatInLowerRoomIsPreferred() {
		manager.join("cafe", user("a"));
		manager.join("cafe", user("b"));
		manager.join("cafe", user("c")); // room 2
		manager.leave("a"); // room 1 has a free seat
		assertThat(manager.join("cafe", user("d")).joined().room()).isEqualTo(1);
	}

	@Test
	void emptyRoomIsDeletedButRoomOneIsKept() {
		manager.join("cafe", user("a"));
		manager.join("cafe", user("b"));
		manager.join("cafe", user("c")); // room 2
		manager.leave("c"); // room 2 deleted
		manager.leave("a");
		manager.leave("b"); // room 1 kept (empty)
		assertThat(manager.join("cafe", user("d")).joined().room()).isEqualTo(1);
		assertThat(manager.join("cafe", user("e")).joined().room()).isEqualTo(1);
		assertThat(manager.join("cafe", user("f")).joined().room()).isEqualTo(2);
	}

	@Test
	void movingToAnotherZoneLeavesPreviousRoom() {
		manager.join("cafe", user("a"));
		manager.join("cafe", user("b"));
		RoomManager.JoinResult r = manager.join("town", user("a"));
		assertThat(r.left().zone()).isEqualTo("cafe");
		assertThat(r.left().users()).extracting(RoomUser::sessionId).containsExactly("b");
		assertThat(r.joined().zone()).isEqualTo("town");
	}

	@Test
	void rejoinSameZoneDoesNotMove() {
		manager.join("cafe", user("a"));
		RoomManager.JoinResult r = manager.join("cafe", user("a"));
		assertThat(r.left()).isNull();
		assertThat(r.joined().users()).hasSize(1);
	}

	@Test
	void joinRoomPutsPairInTheirOwnRoom() {
		manager.join("town", user("a"));
		manager.joinRoom("house", 7, user("a"));
		manager.joinRoom("house", 7, user("b"));
		manager.joinRoom("house", 8, user("c"));
		assertThat(manager.sessionsIn("house", 7)).containsExactly("a", "b");
		assertThat(manager.sessionsIn("house", 8)).containsExactly("c");
		assertThat(manager.sessionsIn("town", 1)).isEmpty();
		manager.leave("c");
		assertThat(manager.sessionsIn("house", 8)).isEmpty(); // 빈 집은 사라짐
	}
}
