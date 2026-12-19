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

	@Column(nullable = false, length = 30)
	private String avatar;

	@Column(nullable = false, unique = true, length = 36)
	private String token;

	@Column(nullable = false)
	private Instant createdAt;

	protected Guest() {
	}

	public Guest(String nickname, String avatar, String token) {
		this.nickname = nickname;
		this.avatar = avatar;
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

	public String getToken() {
		return token;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}
}
