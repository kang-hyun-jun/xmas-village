package com.xmasvillage.guest;

import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.xmasvillage.common.ApiException;
import com.xmasvillage.common.BannedWordFilter;
import com.xmasvillage.common.Texts;

@Service
public class GuestService {

	private static final int NICKNAME_MAX = 8;
	private static final int AVATAR_MAX = 30;

	private final GuestRepository guestRepository;
	private final NicknameRegistry nicknameRegistry;
	private final BannedWordFilter bannedWordFilter;

	public GuestService(GuestRepository guestRepository, NicknameRegistry nicknameRegistry,
			BannedWordFilter bannedWordFilter) {
		this.guestRepository = guestRepository;
		this.nicknameRegistry = nicknameRegistry;
		this.bannedWordFilter = bannedWordFilter;
	}

	@Transactional
	public GuestResponse create(CreateGuestRequest req) {
		String nickname = req.nickname() == null ? "" : req.nickname().strip();
		if (nickname.isEmpty() || Texts.length(nickname) > NICKNAME_MAX) {
			throw ApiException.badRequest("NICKNAME_INVALID", "닉네임은 1~8자여야 합니다.");
		}
		if (nickname.contains("#")) {
			throw ApiException.badRequest("NICKNAME_INVALID", "닉네임에 #은 쓸 수 없습니다.");
		}
		if (bannedWordFilter.containsBannedWord(nickname)) {
			throw ApiException.badRequest("BANNED_WORD", "사용할 수 없는 단어가 포함되어 있습니다.");
		}
		String avatar = req.avatar() == null ? "" : req.avatar().strip();
		if (avatar.isEmpty() || avatar.length() > AVATAR_MAX) {
			throw ApiException.badRequest("AVATAR_INVALID", "아바타를 선택해 주세요.");
		}

		String displayName = nicknameRegistry.reserve(nickname);
		Guest guest = guestRepository.save(new Guest(displayName, avatar, UUID.randomUUID().toString()));
		return GuestResponse.from(guest);
	}

	@Transactional(readOnly = true)
	public Optional<Guest> findByToken(String token) {
		if (token == null || token.isBlank()) {
			return Optional.empty();
		}
		return guestRepository.findByToken(token);
	}

	/** "Bearer xxx" 헤더로 게스트를 찾는다. 없거나 틀리면 401. */
	@Transactional(readOnly = true)
	public Guest authenticate(String authorizationHeader) {
		if (authorizationHeader == null || !authorizationHeader.startsWith("Bearer ")) {
			throw ApiException.unauthorized();
		}
		return findByToken(authorizationHeader.substring("Bearer ".length()).strip())
				.orElseThrow(ApiException::unauthorized);
	}
}
