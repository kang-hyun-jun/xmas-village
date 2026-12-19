package com.xmasvillage;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import com.xmasvillage.guest.NicknameRegistry;

class NicknameRegistryTest {

	@Test
	void duplicateNicknameGetsNumber() {
		NicknameRegistry r = new NicknameRegistry();
		assertThat(r.reserve("산타")).isEqualTo("산타");
		assertThat(r.reserve("산타")).isEqualTo("산타#2");
		assertThat(r.reserve("산타")).isEqualTo("산타#3");
	}

	@Test
	void releasedAfterLastDisconnect() {
		NicknameRegistry r = new NicknameRegistry();
		String name = r.reserve("루돌프");
		r.connected(name);
		r.disconnected(name);
		assertThat(r.reserve("루돌프")).isEqualTo("루돌프");
	}
}
