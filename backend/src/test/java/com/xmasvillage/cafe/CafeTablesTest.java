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
	void noCardUntilHostChoosesMode() {
		tables.sit(1, user("a"), 1, null, 0);
		assertThat(tables.chooseMode("a", "topic", 0).ok()).isFalse(); // 혼자면 못 고름
		tables.sit(1, user("b"), 1, null, 0);
		assertThat(tables.topicOf(1, 1)).isNull();
		assertThat(tables.chooseMode("b", "topic", 0).error()).contains("방장");
		assertThat(tables.chooseMode("a", "chess", 0).ok()).isFalse();
		assertThat(tables.chooseMode("a", "topic", 0).ok()).isTrue();
		assertThat(tables.topicOf(1, 1).options()).isNull();
		assertThat(tables.chooseMode("a", "balance", 0).ok()).isTrue();
		assertThat(tables.topicOf(1, 1).options()).isNotNull();
	}

	@Test
	void hostPassesToNextWhenHostLeaves() {
		tables.sit(1, user("a"), 1, null, 0);
		tables.sit(1, user("b"), 1, null, 0);
		tables.sit(1, user("c"), 1, null, 0);
		assertThat(tables.hosts(1).get("1")).isEqualTo((long) "a".hashCode());
		tables.leave("a", "a", 0);
		assertThat(tables.hosts(1).get("1")).isEqualTo((long) "b".hashCode());
		assertThat(tables.chooseMode("b", "topic", 0).ok()).isTrue();
	}

	@Test
	void cardResetsWhenOneLeft() {
		tables.sit(1, user("a"), 1, null, 0);
		tables.sit(1, user("b"), 1, null, 0);
		tables.chooseMode("a", "topic", 0);
		tables.leave("b", "b", 0);
		assertThat(tables.topicOf(1, 1)).isNull();
		assertThat(tables.hosts(1).get("1")).isEqualTo((long) "a".hashCode());
	}

	@Test
	void balanceVoteClosesAfterDeadline() {
		tables.sit(1, user("a"), 1, null, 0);
		tables.sit(1, user("b"), 1, null, 0);
		tables.chooseMode("a", "balance", 0);
		tables.vote("a", 0, 1_000);
		tables.vote("b", 1, 2_000);
		tables.vote("b", 0, 3_000); // 마감 전에는 바꿀 수 있음
		tables.tick(CafeTables.BALANCE_VOTE_MS);
		assertThat(tables.closedOf(1, 1)).isTrue();
		tables.vote("b", 1, CafeTables.BALANCE_VOTE_MS + 1); // 마감 뒤에는 무시
		assertThat(tables.votesOf(1, 1)).containsExactly(2, 0);
	}

	@Test
	void topicModeHasNoDeadline() {
		tables.sit(1, user("a"), 1, null, 0);
		tables.sit(1, user("b"), 1, null, 0);
		tables.chooseMode("a", "topic", 0);
		tables.tick(Long.MAX_VALUE);
		assertThat(tables.closedOf(1, 1)).isFalse();
	}

	@Test
	void sittingAtAnotherTableLeavesFirst() {
		tables.sit(1, user("a"), 1, null, 0);
		tables.sit(1, user("b"), 1, null, 0);
		tables.chooseMode("a", "topic", 0);
		tables.sit(1, user("a"), 2, null, 0);
		assertThat(tables.topicOf(1, 1)).isNull(); // 테이블 1 에 한 명만 남음
		assertThat(tables.snapshot(1).get("2")).filteredOn(s -> s != null).hasSize(1);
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
			assertThat(deck.pick(false, 1, used, random).options()).isNull(); // 다 쓰면 다시 섞어서 계속 나옴
			assertThat(deck.pick(true, 1, used, random).options()).isNotNull();
		}
	}

	@Test
	void realTopicFileLoads() throws Exception {
		TopicDeck real = new TopicDeck(new ObjectMapper());
		assertThat(real.pick(false, 3, new HashSet<>(), new Random(1)).depth()).isEqualTo(3);
		assertThat(real.pick(true, 1, new HashSet<>(), new Random(1)).options()).hasSize(2);
	}
}
