package com.xmasvillage.ws;

import java.util.LinkedHashMap;
import java.util.Map;

import com.xmasvillage.zone.RoomUser;

/** 접속자 한 명의 캐릭터 상태 (서버 메모리). 세션마다 하나. */
public class PlayerState {

	static final double MAX_COORD = 4000;

	final RateLimiter chatLimiter = RateLimiter.chat();
	final RateLimiter emoteLimiter = RateLimiter.emote();
	// 눈 놀이 (town)
	final RateLimiter rollLimiter = new RateLimiter(200, 1_000, 5);
	final RateLimiter snowmanLimiter = new RateLimiter(8_000, 8_000, 1);
	final RateLimiter snowmanHitLimiter = new RateLimiter(80, 1_000, 12);
	final RateLimiter throwLimiter = new RateLimiter(250, 1_000, 4);
	final RateLimiter snowHitLimiter = new RateLimiter(250, 1_000, 4);

	private double x = 100;
	private double y = 100;
	private String dir = "down";
	private boolean moving;
	private boolean sit;
	private int channel;

	synchronized void moveTo(double x, double y) {
		this.x = clamp(x);
		this.y = clamp(y);
	}

	synchronized void update(double x, double y, String dir, boolean moving, boolean sit) {
		moveTo(x, y);
		if (dir != null) {
			this.dir = dir;
		}
		this.moving = moving;
		this.sit = sit;
	}

	/** 다른 구역으로 들어갈 때: 앉기 해제, DJ 가 아니면 채널 0 */
	synchronized void enterZone(String zone, double x, double y) {
		moveTo(x, y);
		this.moving = false;
		this.sit = false;
		if (!"dj".equals(zone)) {
			this.channel = 0;
		}
	}

	synchronized void setChannel(int channel) {
		this.channel = channel;
	}

	synchronized int channel() {
		return channel;
	}

	/** 이동 이벤트용 */
	synchronized Map<String, Object> motion(long userId) {
		Map<String, Object> m = new LinkedHashMap<>();
		m.put("userId", userId);
		m.put("x", x);
		m.put("y", y);
		m.put("dir", dir);
		m.put("moving", moving);
		m.put("sit", sit);
		return m;
	}

	/** zone_state 의 users 항목 */
	synchronized Map<String, Object> view(RoomUser u) {
		Map<String, Object> m = new LinkedHashMap<>();
		m.put("userId", u.userId());
		m.put("nickname", u.nickname());
		m.put("avatar", u.avatar());
		m.put("acc", u.acc());
		m.put("x", x);
		m.put("y", y);
		m.put("dir", dir);
		m.put("moving", moving);
		m.put("sit", sit);
		m.put("channel", channel);
		return m;
	}

	private static double clamp(double v) {
		return Math.min(MAX_COORD, Math.max(0, v));
	}
}
