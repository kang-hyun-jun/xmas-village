package com.xmasvillage.ornament;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** 트리 장식. 작성자 닉네임/아바타는 작성 시점 값으로 저장한다. */
@Entity
@Table(name = "tree_ornaments")
public class Ornament {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private OrnamentKind kind;

	@Column(nullable = false, length = 80)
	private String text;

	@Column(nullable = false)
	private Long guestId;

	@Column(nullable = false, length = 20)
	private String nickname;

	@Column(nullable = false, length = 30)
	private String avatar;

	/** 트리 위 가로 위치 -0.5..0.5 (그 높이의 트리 폭 기준) */
	@Column(nullable = false)
	private Double u;

	/** 트리 위 세로 위치 0(위)..1(아래) */
	@Column(nullable = false)
	private Double v;

	@Column(nullable = false)
	private Instant createdAt;

	protected Ornament() {
	}

	public Ornament(OrnamentKind kind, String text, Long guestId, String nickname, String avatar, double u, double v) {
		this.u = u;
		this.v = v;
		this.kind = kind;
		this.text = text;
		this.guestId = guestId;
		this.nickname = nickname;
		this.avatar = avatar;
		this.createdAt = Instant.now();
	}

	public Long getId() {
		return id;
	}

	public OrnamentKind getKind() {
		return kind;
	}

	public String getText() {
		return text;
	}

	public String getNickname() {
		return nickname;
	}

	public String getAvatar() {
		return avatar;
	}

	public double getU() {
		return u;
	}

	public double getV() {
		return v;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}
}
