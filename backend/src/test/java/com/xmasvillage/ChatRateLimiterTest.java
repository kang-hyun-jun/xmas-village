package com.xmasvillage;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import com.xmasvillage.ws.ChatRateLimiter;

class ChatRateLimiterTest {

	@Test
	void blocksTooFastAndTooMany() {
		ChatRateLimiter limiter = new ChatRateLimiter();
		assertThat(limiter.tryAcquire("s", 0)).isTrue();
		assertThat(limiter.tryAcquire("s", 100)).isFalse(); // 0.5초 이내
		for (int i = 1; i <= 4; i++) {
			assertThat(limiter.tryAcquire("s", i * 600L)).isTrue();
		}
		assertThat(limiter.tryAcquire("s", 3_000)).isFalse(); // 5초에 5개 초과
		assertThat(limiter.tryAcquire("s", 5_000)).isTrue(); // 첫 메시지가 창 밖으로
	}
}
