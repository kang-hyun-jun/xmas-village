package com.xmasvillage.guest;

import java.util.ArrayList;
import java.util.List;

import com.xmasvillage.common.ApiException;
import com.xmasvillage.common.Texts;

/** 프로필 태그 목록과 검증. 태그별 대화 주제는 tag-topics.json */
public final class Profiles {

	public static final List<String> TAGS = List.of(
			"영화", "드라마", "음악", "게임", "독서", "운동", "여행", "요리", "사진", "그림",
			"카페투어", "맛집", "고양이", "강아지", "아이돌", "애니",
			"집콕", "야행성", "아침형", "수다쟁이", "경청러",
			"연말회고", "새해다짐", "크리스마스덕후");
	public static final int TAGS_MAX = 5;
	public static final int BIO_MAX = 40;

	private Profiles() {
	}

	/** 목록에 있는 태그만, 중복 없이, 최대 5개 */
	public static List<String> validateTags(List<String> tags) {
		if (tags == null) {
			return List.of();
		}
		List<String> out = new ArrayList<>();
		for (String t : tags) {
			String tag = t == null ? "" : t.strip();
			if (!TAGS.contains(tag)) {
				throw ApiException.badRequest("TAG_INVALID", "없는 태그예요: " + tag);
			}
			if (!out.contains(tag)) {
				out.add(tag);
			}
		}
		if (out.size() > TAGS_MAX) {
			throw ApiException.badRequest("TAG_INVALID", "태그는 " + TAGS_MAX + "개까지 고를 수 있어요.");
		}
		return out;
	}

	public static String validateBio(String bio) {
		String b = bio == null ? "" : bio.strip();
		if (Texts.length(b) > BIO_MAX) {
			throw ApiException.badRequest("BIO_INVALID", "한 줄 소개는 " + BIO_MAX + "자까지 쓸 수 있어요.");
		}
		return b;
	}

	static String join(List<String> tags) {
		return String.join(",", tags);
	}

	static List<String> split(String tags) {
		return tags == null || tags.isBlank() ? List.of() : List.of(tags.split(","));
	}
}
