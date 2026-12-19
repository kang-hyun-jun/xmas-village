package com.xmasvillage.guest;

import java.util.List;

/** 프론트 shared/types.ts 의 CHAR_COLORS, ACCESSORIES 와 같은 값 */
public final class Avatars {

	public static final List<String> COLORS = List.of("blue", "orange", "yellow", "pink", "green", "purple", "snow");
	public static final List<String> ACCESSORIES = List.of("none", "glasses", "scarf");

	private Avatars() {
	}
}
