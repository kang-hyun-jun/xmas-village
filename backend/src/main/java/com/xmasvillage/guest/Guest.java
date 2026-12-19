package com.xmasvillage.guest;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "guests")
public class Guest {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	/** 화면 표시용 닉네임 (중복 시 "#2" 등이 붙은 값) */
	@Column(nullable = false, length = 20)
	private String nickname;

	/** 캐릭터 색 (Avatars.COLORS) */
	@Column(nullable = false, length = 30)
	private String avatar;

	/** 액세서리 (Avatars.ACCESSORIES) */
	@Column(length = 10)
	private String acc;

	/** 한 줄 소개 */
	@Column(length = 60)
	private String bio;

	/** 프로필 태그 (Profiles.TAGS, 쉼표로 구분) */
	@Column(length = 200)
	private String tags;

	@Column(nullable = false, unique = true, length = 36)
	private String token;

	@Column(nullable = false)
	private Instant createdAt;

	protected Guest() {
	}

	public Guest(String nickname, String avatar, String acc, String token) {
		this(nickname, avatar, acc, java.util.List.of(), "", token);
	}

	public Guest(String nickname, String avatar, String acc, java.util.List<String> tags, String bio, String token) {
		this.nickname = nickname;
		this.avatar = avatar;
		this.acc = acc;
		this.tags = Profiles.join(tags);
		this.bio = bio;
		this.token = token;
		this.createdAt = Instant.now();
	}

	public Long getId() {
		return id;
	}

	public String getNickname() {
		return nickname;
	}

	public String getAvatar() {
		return avatar;
	}

	public String getAcc() {
		return acc == null ? "none" : acc;
	}

	public java.util.List<String> getTags() {
		return Profiles.split(tags);
	}

	public String getBio() {
		return bio == null ? "" : bio;
	}

	public String getToken() {
		return token;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}
}
