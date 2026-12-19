package com.xmasvillage.ornament;

import java.util.List;
import java.util.random.RandomGenerator;

/** 새 장식 위치: 후보 24개 중 기존 장식과 가장 멀리 떨어진 곳 (팀원 Node 서버와 같은 방식) */
final class OrnamentPlacer {

	record Pos(double u, double v) {
	}

	private OrnamentPlacer() {
	}

	static Pos place(List<Pos> existing, RandomGenerator random) {
		Pos best = new Pos(0, 0.5);
		double bestDist = -1;
		for (int i = 0; i < 24; i++) {
			double v = 0.15 + random.nextDouble() * 0.8;
			double u = (random.nextDouble() - 0.5) * 0.85;
			double d = Double.POSITIVE_INFINITY;
			for (Pos o : existing) {
				double dx = (o.u() * o.v() - u * v) * 1.2;
				double dy = o.v() - v;
				d = Math.min(d, dx * dx + dy * dy);
			}
			if (d > bestDist) {
				bestDist = d;
				best = new Pos(u, v);
			}
		}
		return best;
	}
}
