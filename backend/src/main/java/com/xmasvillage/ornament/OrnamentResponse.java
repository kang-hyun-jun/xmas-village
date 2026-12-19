package com.xmasvillage.ornament;

import java.time.Instant;

public record OrnamentResponse(Long id, String kind, String text, String nickname, String avatar, double u, double v,
		Instant createdAt) {

	static OrnamentResponse from(Ornament o) {
		return new OrnamentResponse(o.getId(), o.getKind().value(), o.getText(), o.getNickname(), o.getAvatar(),
				o.getU(), o.getV(), o.getCreatedAt());
	}
}
