package com.xmasvillage.ornament;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.xmasvillage.common.ApiException;
import com.xmasvillage.common.BannedWordFilter;
import com.xmasvillage.common.Texts;
import com.xmasvillage.guest.Guest;

@Service
public class OrnamentService {

	private static final int TEXT_MAX = 40;

	private final OrnamentRepository ornamentRepository;
	private final BannedWordFilter bannedWordFilter;

	public OrnamentService(OrnamentRepository ornamentRepository, BannedWordFilter bannedWordFilter) {
		this.ornamentRepository = ornamentRepository;
		this.bannedWordFilter = bannedWordFilter;
	}

	@Transactional(readOnly = true)
	public List<OrnamentResponse> findAll() {
		return ornamentRepository.findAllByOrderByIdAsc().stream().map(OrnamentResponse::from).toList();
	}

	@Transactional
	public OrnamentResponse create(Guest guest, CreateOrnamentRequest req) {
		OrnamentKind kind = OrnamentKind.parse(req.kind())
				.orElseThrow(() -> ApiException.badRequest("INVALID_KIND", "kind 는 star, bell, sock, letter 중 하나여야 합니다."));
		String text = req.text() == null ? "" : req.text().strip();
		if (text.isEmpty() || Texts.length(text) > TEXT_MAX) {
			throw ApiException.badRequest("TEXT_INVALID", "장식 글은 1~40자여야 합니다.");
		}
		if (bannedWordFilter.containsBannedWord(text)) {
			throw ApiException.badRequest("BANNED_WORD", "사용할 수 없는 단어가 포함되어 있습니다.");
		}
		Ornament saved = ornamentRepository
				.save(new Ornament(kind, text, guest.getId(), guest.getNickname(), guest.getAvatar()));
		return OrnamentResponse.from(saved);
	}
}
