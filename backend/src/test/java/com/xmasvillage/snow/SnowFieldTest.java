package com.xmasvillage.snow;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.xmasvillage.ws.SessionRegistry;
import com.xmasvillage.zone.RoomManager;
import com.xmasvillage.zone.ZoneProperties;

class SnowFieldTest {

	SnowField field = new SnowField(new SessionRegistry(new ObjectMapper().findAndRegisterModules()),
			new RoomManager(new ZoneProperties(Map.of("town", 20))));

	@Test
	void snowmanIsListedPerRoom() {
		SnowField.Snowman s = field.make(1, 254, 429, 1000);
		assertThat(field.snapshot(1)).hasSize(1);
		assertThat(field.snapshot(1).get(0)).containsEntry("id", s.id()).containsEntry("hits", 0);
		assertThat(field.snapshot(2)).isEmpty();
	}

	@Test
	void tenHitsBreakIt() {
		SnowField.Snowman s = field.make(1, 10, 10, 0);
		for (int i = 1; i < SnowField.HITS_TO_BREAK; i++) {
			SnowField.Hit h = field.hit(1, s.id());
			assertThat(h.broken()).isFalse();
			assertThat(h.hits()).isEqualTo(i);
		}
		assertThat(field.hit(1, s.id()).broken()).isTrue();
		assertThat(field.snapshot(1)).isEmpty();
		assertThat(field.hit(1, s.id())).isNull();
	}

	@Test
	void hitInOtherRoomIsIgnored() {
		SnowField.Snowman s = field.make(1, 10, 10, 0);
		assertThat(field.hit(2, s.id())).isNull();
	}

	@Test
	void meltsAfterTenMinutes() {
		field.make(1, 10, 10, 0);
		field.make(1, 20, 20, 300_000);
		assertThat(field.expire(SnowField.MELT_MS - 1)).isEmpty();
		assertThat(field.expire(SnowField.MELT_MS)).hasSize(1);
		assertThat(field.snapshot(1)).hasSize(1);
	}

	@Test
	void roomLimitAndCoordinateClamp() {
		for (int i = 0; i < SnowField.MAX_PER_ROOM; i++) {
			assertThat(field.make(1, -5, 9999, 0)).isNotNull();
		}
		assertThat(field.make(1, 0, 0, 0)).isNull();
		assertThat(field.snapshot(1).get(0)).containsEntry("x", 0.0).containsEntry("y", 4000.0);
	}
}
