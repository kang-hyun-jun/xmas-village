package com.xmasvillage.common;

public final class Texts {

	private Texts() {
	}

	/** 이모지 등도 1자로 세는 글자 수 */
	public static int length(String s) {
		return s.codePointCount(0, s.length());
	}
}
