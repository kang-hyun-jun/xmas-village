package com.xmasvillage.talk;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.Random;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.xmasvillage.common.ApiException;
import com.xmasvillage.guest.Profiles;

class TalkMatcherTest {

	TalkMatcher talk = new TalkMatcher();

	@Test
	void acceptCreatesHouseForBoth() {
		TalkMatcher.RequestResult r = talk.request(1, 2, 0);
		assertThat(r.ok()).isTrue();
		TalkMatcher.Response res = talk.respond(2, r.request().id(), true, 1_000);
		assertThat(res.status()).isEqualTo(TalkMatcher.Status.MATCHED);
		assertThat(talk.houseOf(1)).isEqualTo(res.house()).isEqualTo(talk.houseOf(2)).isGreaterThan(1);
		assertThat(talk.partnerOf(1)).isEqualTo(2L);
	}

	@Test
	void declineAndWrongResponder() {
		long id = talk.request(1, 2, 0).request().id();
		assertThat(talk.respond(3, id, true, 0).status()).isEqualTo(TalkMatcher.Status.GONE); // 받은 사람만
		assertThat(talk.respond(2, id, false, 0).status()).isEqualTo(TalkMatcher.Status.DECLINED);
		assertThat(talk.houseOf(1)).isNull();
	}

	@Test
	void requestRules() {
		assertThat(talk.request(1, 1, 0).ok()).isFalse();
		assertThat(talk.request(1, 2, 0).ok()).isTrue();
		assertThat(talk.request(1, 3, 0).error()).contains("기다리는"); // 하나만
		assertThat(talk.request(2, 1, 0).error()).contains("먼저 신청");
		assertThat(talk.request(1, 3, TalkMatcher.REQUEST_TTL_MS).ok()).isTrue(); // 만료 뒤에는 새로
	}

	@Test
	void expiredRequestIsGone() {
		long id = talk.request(1, 2, 0).request().id();
		assertThat(talk.respond(2, id, true, TalkMatcher.REQUEST_TTL_MS).status()).isEqualTo(TalkMatcher.Status.GONE);
	}

	@Test
	void newMatchEndsOldOne() {
		talk.respond(2, talk.request(1, 2, 0).request().id(), true, 0);
		TalkMatcher.Response res = talk.respond(3, talk.request(1, 3, 0).request().id(), true, 0);
		assertThat(res.ended()).hasSize(1);
		assertThat(res.ended().get(0)).containsExactly(2L, 1L); // 2 가 1 을 잃음
		assertThat(talk.houseOf(2)).isNull();
		assertThat(talk.partnerOf(1)).isEqualTo(3L);
	}

	@Test
	void leavingAfterBothEnteredEndsMatch() {
		int house = talk.respond(2, talk.request(1, 2, 0).request().id(), true, 0).house();
		talk.enteredHouse(1, house);
		assertThat(talk.leftHouse(1, house)).isNull(); // 상대가 아직 안 들어옴: 계속 이어짐
		talk.enteredHouse(1, house);
		talk.enteredHouse(2, house);
		assertThat(talk.leftHouse(2, house)).isEqualTo(1L);
		assertThat(talk.houseOf(1)).isNull();
		assertThat(talk.request(1, 3, 0).ok()).isTrue(); // 새 상대에게 신청 가능
	}

	@Test
	void disconnectEndsMatch() {
		talk.respond(2, talk.request(1, 2, 0).request().id(), true, 0);
		assertThat(talk.disconnect(1)).isEqualTo(2L);
		assertThat(talk.houseOf(2)).isNull();
	}

	@Test
	void tagTopicsDoNotRepeatUntilUsedUp() throws Exception {
		TagTopics topics = new TagTopics(Map.of("영화", List.of("a", "b")));
		Random random = new Random(1);
		String first = topics.pick(5, "영화", random);
		assertThat(topics.pick(5, "영화", random)).isNotEqualTo(first);
		assertThat(topics.pick(5, "영화", random)).isIn("a", "b");
		TagTopics real = new TagTopics(new ObjectMapper());
		for (String tag : Profiles.TAGS) {
			assertThat(real.has(tag)).as(tag).isTrue(); // 모든 태그에 질문이 있다
		}
	}

	@Test
	void profileValidation() {
		assertThat(Profiles.validateTags(List.of("영화", "영화", "고양이"))).containsExactly("영화", "고양이");
		assertThat(Profiles.validateTags(null)).isEmpty();
		org.assertj.core.api.Assertions.assertThatThrownBy(() -> Profiles.validateTags(List.of("없는태그")))
				.isInstanceOf(ApiException.class);
		org.assertj.core.api.Assertions.assertThatThrownBy(
				() -> Profiles.validateTags(List.of("영화", "드라마", "음악", "게임", "독서", "운동")))
				.isInstanceOf(ApiException.class);
		org.assertj.core.api.Assertions.assertThatThrownBy(() -> Profiles.validateBio("가".repeat(41)))
				.isInstanceOf(ApiException.class);
	}
}
