package com.xmasvillage.cafe;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.xmasvillage.ws.SessionRegistry;
import com.xmasvillage.zone.RoomManager;
import com.xmasvillage.zone.RoomUser;
import com.xmasvillage.zone.ZoneProperties;

class CafeTablesTest {

	TopicDeck deck = new TopicDeck(List.of(
			new Topic("a", "ice", 1, "A", null),
			new Topic("b", "ice", 2, "B", null),
			new Topic("c", "balance", 1, "C", List.of("x", "y"))));
	CafeTables tables = new CafeTables(new SessionRegistry(new ObjectMapper().findAndRegisterModules()),
			new RoomManager(new ZoneProperties(Map.of("cafe", 20))), deck);

	RoomUser user(String id) {
		return new RoomUser(id, id.hashCode(), id, "blue", "none");
	}

	@Test
	void fifthPersonCannotSit() {
		for (String id : List.of("a", "b", "c", "d")) {
			assertThat(tables.sit(1, user(id), 1, null, 0).ok()).isTrue();
		}
		CafeTables.SitResult r = tables.sit(1, user("e"), 1, null, 0);
		assertThat(r.ok()).isFalse();
		assertThat(r.error()).contains("4/4");
	}

	@Test
	void requestedSeatOrFirstFree() {
		assertThat(tables.sit(1, user("a"), 2, 3, 0).seat()).isEqualTo(3);
		assertThat(tables.sit(1, user("b"), 2, 3, 0).seat()).isEqualTo(0); // 3번 자리는 찼으니 빈 첫 자리
	}

	@Test
	void topicAppearsWithTwoAndDisappearsWithOne() {
		tables.sit(1, user("a"), 1, null, 0);
		assertThat(tables.topicOf(1, 1)).isNull();
		tables.sit(1, user("b"), 1, null, 0);
		assertThat(tables.topicOf(1, 1)).isNotNull();
		tables.leave("b", "b", 0);
		assertThat(tables.topicOf(1, 1)).isNull();
	}

	@Test
	void nextTopicHasCooldown() {
		tables.sit(1, user("a"), 1, null, 0);
		tables.sit(1, user("b"), 1, null, 0);
		assertThat(tables.nextTopic("a", "a", 5_000).ok()).isFalse();
		assertThat(tables.nextTopic("a", "a", 20_000).ok()).isTrue();
	}

	@Test
	void sittingAtAnotherTableLeavesFirst() {
		tables.sit(1, user("a"), 1, null, 0);
		tables.sit(1, user("b"), 1, null, 0);
		tables.sit(1, user("a"), 2, null, 0);
		assertThat(tables.topicOf(1, 1)).isNull(); // 테이블 1 에 한 명만 남음
		assertThat(tables.snapshot(1).get("2")).filteredOn(s -> s != null).hasSize(1);
	}

	@Test
	void quietTableGetsNewTopic() {
		tables.sit(1, user("a"), 1, null, 0);
		tables.sit(1, user("b"), 1, null, 0);
		Topic first = tables.topicOf(1, 1);
		tables.tick(CafeTables.TOPIC_IDLE_MS + 1);
		assertThat(tables.topicOf(1, 1)).isNotEqualTo(first);
	}

	@Test
	void chatOnlyWhenSeated() {
		assertThat(tables.chat("a", 1, "a", "blue", "hi", 0)).isFalse();
		tables.sit(1, user("a"), 1, null, 0);
		assertThat(tables.chat("a", 1, "a", "blue", "hi", 0)).isTrue();
	}

	@Test
	void deckDepthAndReuse() {
		assertThat(TopicDeck.depthFor(0)).isEqualTo(1);
		assertThat(TopicDeck.depthFor(10)).isEqualTo(2);
		assertThat(TopicDeck.depthFor(99)).isEqualTo(3);
		Set<String> used = new HashSet<>();
		Random random = new Random(1);
		for (int i = 0; i < 10; i++) {
			assertThat(deck.pick(1, used, random)).isNotNull(); // 다 쓰면 다시 섞어서 계속 나옴
		}
	}

	@Test
	void realTopicFileLoads() throws Exception {
		TopicDeck real = new TopicDeck(new ObjectMapper());
		assertThat(real.pick(3, new HashSet<>(), new Random(1)).depth()).isEqualTo(3);
	}
}
