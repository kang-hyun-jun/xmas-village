package com.xmasvillage.ornament;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.xmasvillage.common.ApiException;
import com.xmasvillage.common.BannedWordFilter;
import com.xmasvillage.common.Texts;
import com.xmasvillage.guest.Guest;

@Service
public class OrnamentService {

	private static final int TEXT_MAX = 80;
	private static final long MIN_INTERVAL_MS = 8_000;

	private final OrnamentRepository ornamentRepository;
	private final BannedWordFilter bannedWordFilter;
	/** guestId -> 마지막 장식 시각 (도배 방지) */
	private final Map<Long, Long> lastAddedAt = new ConcurrentHashMap<>();

	public OrnamentService(OrnamentRepository ornamentRepository, BannedWordFilter bannedWordFilter) {
		this.ornamentRepository = ornamentRepository;
		this.bannedWordFilter = bannedWordFilter;
	}

	/** 오래된 순 (최신 400개) */
	@Transactional(readOnly = true)
	public List<OrnamentResponse> findAll() {
		List<OrnamentResponse> list = new ArrayList<>(
				ornamentRepository.findTop400ByOrderByIdDesc().stream().map(OrnamentResponse::from).toList());
		java.util.Collections.reverse(list);
		return list;
	}

	@Transactional
	public synchronized OrnamentResponse create(Guest guest, CreateOrnamentRequest req) {
		OrnamentKind kind = OrnamentKind.parse(req.kind())
				.orElseThrow(() -> ApiException.badRequest("INVALID_KIND",
						"kind 는 ball, gold, bell, candy, gift, bow, stocking, candle, wreath 중 하나여야 합니다."));
		String text = req.text() == null ? "" : req.text().strip();
		if (text.isEmpty() || Texts.length(text) > TEXT_MAX) {
			throw ApiException.badRequest("TEXT_INVALID", "장식 메시지는 1~80자여야 합니다.");
		}
		if (bannedWordFilter.containsBannedWord(text)) {
			throw ApiException.badRequest("BANNED_WORD", "사용할 수 없는 단어가 포함되어 있습니다.");
		}
		long now = System.currentTimeMillis();
		Long last = lastAddedAt.get(guest.getId());
		if (last != null && now - last < MIN_INTERVAL_MS) {
			throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_FAST", "잠시 후 다시 달아 주세요.");
		}

		List<OrnamentPlacer.Pos> existing = ornamentRepository.findTop400ByOrderByIdDesc().stream()
				.map(o -> new OrnamentPlacer.Pos(o.getU(), o.getV())).toList();
		OrnamentPlacer.Pos pos = OrnamentPlacer.place(existing, ThreadLocalRandom.current());
		Ornament saved = ornamentRepository.save(
				new Ornament(kind, text, guest.getId(), guest.getNickname(), guest.getAvatar(), pos.u(), pos.v()));
		lastAddedAt.put(guest.getId(), now);
		return OrnamentResponse.from(saved);
	}
}
