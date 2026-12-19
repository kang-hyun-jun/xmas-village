package com.xmasvillage.ornament;

import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;

/** 프론트 shared/types.ts 의 ORNAMENTS 와 같은 값 */
public enum OrnamentKind {
	BALL, GOLD, BELL, CANDY, GIFT, BOW, STOCKING, CANDLE, WREATH;

	public String value() {
		return name().toLowerCase(Locale.ROOT);
	}

	public static Optional<OrnamentKind> parse(String s) {
		return Arrays.stream(values()).filter(k -> k.value().equals(s)).findFirst();
	}
}
