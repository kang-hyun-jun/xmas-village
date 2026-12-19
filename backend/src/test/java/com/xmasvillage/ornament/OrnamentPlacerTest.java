package com.xmasvillage.ornament;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

import org.junit.jupiter.api.Test;

class OrnamentPlacerTest {

	@Test
	void positionsStayOnTree() {
		Random random = new Random(1);
		List<OrnamentPlacer.Pos> placed = new ArrayList<>();
		for (int i = 0; i < 100; i++) {
			OrnamentPlacer.Pos p = OrnamentPlacer.place(placed, random);
			assertThat(p.u()).isBetween(-0.5, 0.5);
			assertThat(p.v()).isBetween(0.0, 1.0);
			placed.add(p);
		}
	}
}
