package com.xmasvillage;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import com.xmasvillage.ws.RateLimiter;

class RateLimiterTest {

	@Test
	void chatBlocksTooFastAndTooMany() {
		RateLimiter limiter = RateLimiter.chat();
		assertThat(limiter.tryAcquire(0)).isTrue();
		assertThat(limiter.tryAcquire(100)).isFalse(); // 0.5초 이내
		for (int i = 1; i <= 4; i++) {
			assertThat(limiter.tryAcquire(i * 600L)).isTrue();
		}
		assertThat(limiter.tryAcquire(3_000)).isFalse(); // 5초에 5개 초과
		assertThat(limiter.tryAcquire(5_000)).isTrue(); // 첫 메시지가 창 밖으로
	}

	@Test
	void emoteAllowsFourPerThreeSeconds() {
		RateLimiter limiter = RateLimiter.emote();
		for (int i = 0; i < 4; i++) {
			assertThat(limiter.tryAcquire(i * 10L)).isTrue();
		}
		assertThat(limiter.tryAcquire(100)).isFalse();
		assertThat(limiter.tryAcquire(3_000)).isTrue();
	}
}
