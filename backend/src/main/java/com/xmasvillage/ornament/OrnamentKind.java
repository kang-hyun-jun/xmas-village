package com.xmasvillage.ornament;

import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;

public enum OrnamentKind {
	STAR, BELL, SOCK, LETTER;

	public String value() {
		return name().toLowerCase(Locale.ROOT);
	}

	public static Optional<OrnamentKind> parse(String s) {
		return Arrays.stream(values()).filter(k -> k.value().equals(s)).findFirst();
	}
}
