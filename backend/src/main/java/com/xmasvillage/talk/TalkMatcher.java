package com.xmasvillage.talk;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Component;

/**
 * 1:1 대화 신청과 둘만의 집 (서버 메모리).
 * - 한 사람은 답을 기다리는 신청을 하나만 보낼 수 있다. 신청은 30초 뒤 만료.
 * - 수락하면 두 사람에게 새 집(house 구역의 방 번호)이 생긴다. 이전에 이어져 있던 상대가 있으면 그 연결은 끝난다.
 * - 연결은 두 사람 모두 집에 들어갔다가 한 명이 나오거나, 다른 사람과 새로 이어지거나, 접속이 끊기면 끝난다.
 */
@Component
public class TalkMatcher {

	public static final String ZONE = "house";
	public static final long REQUEST_TTL_MS = 30_000;

	public record Request(long id, long from, long to, long createdAt) {
	}

	public record RequestResult(boolean ok, String error, Request request) {
	}

	public enum Status { MATCHED, DECLINED, GONE }

	/** ended: 새로 이어지면서 연결이 끊긴 (이전 상대, 그 상대가 잃은 사람) 쌍 */
	public record Response(Status status, Request request, int house, List<long[]> ended) {
	}

	private record Match(int house, long partner) {
	}

	private final Map<Long, Request> pending = new HashMap<>();
	private final Map<Long, Match> matches = new HashMap<>();
	/** 집 번호 -> 그 집에 한 번이라도 들어간 사람 */
	private final Map<Integer, java.util.Set<Long>> entered = new HashMap<>();
	private long nextRequest = 1;
	private int nextHouse = 2; // house 1번 방은 RoomManager 가 항상 두므로 쓰지 않는다

	public synchronized RequestResult request(long from, long to, long now) {
		expire(now);
		if (from == to) {
			return new RequestResult(false, "나에게는 신청할 수 없어요", null);
		}
		Match m = matches.get(from);
		if (m != null && m.partner() == to) {
			return new RequestResult(false, "이미 함께 대화하기로 했어요. 화살표를 따라 집으로 가 보세요", null);
		}
		for (Request r : pending.values()) {
			if (r.from() == from) {
				return new RequestResult(false, "답을 기다리는 신청이 있어요", null);
			}
			if (r.from() == to && r.to() == from) {
				return new RequestResult(false, "상대가 먼저 신청했어요. 수락해 보세요!", null);
			}
		}
		Request r = new Request(nextRequest++, from, to, now);
		pending.put(r.id(), r);
		return new RequestResult(true, null, r);
	}

	public synchronized Response respond(long responder, long requestId, boolean accept, long now) {
		expire(now);
		Request r = pending.get(requestId);
		if (r == null || r.to() != responder) {
			return new Response(Status.GONE, r, 0, List.of());
		}
		pending.remove(requestId);
		if (!accept) {
			return new Response(Status.DECLINED, r, 0, List.of());
		}
		List<long[]> ended = new ArrayList<>();
		for (long who : new long[] { r.from(), r.to() }) {
			Match old = matches.remove(who);
			if (old != null && old.partner() != r.from() && old.partner() != r.to()) {
				matches.remove(old.partner());
				ended.add(new long[] { old.partner(), who });
			}
		}
		int house = nextHouse++;
		matches.put(r.from(), new Match(house, r.to()));
		matches.put(r.to(), new Match(house, r.from()));
		return new Response(Status.MATCHED, r, house, ended);
	}

	/** 내 집에 들어왔다 */
	public synchronized void enteredHouse(long userId, int house) {
		Match m = matches.get(userId);
		if (m != null && m.house() == house) {
			entered.computeIfAbsent(house, h -> new java.util.HashSet<>()).add(userId);
		}
	}

	/** 집에서 나왔다. 두 사람 모두 들어왔던 집이면 대화를 끝내고 상대를 돌려준다 (아니면 null) */
	public synchronized Long leftHouse(long userId, int house) {
		Match m = matches.get(userId);
		java.util.Set<Long> in = entered.get(house);
		if (m == null || m.house() != house || in == null || !in.contains(userId) || !in.contains(m.partner())) {
			return null;
		}
		matches.remove(userId);
		matches.remove(m.partner());
		entered.remove(house);
		return m.partner();
	}

	/** 이어진 집 번호 (없으면 null) */
	public synchronized Integer houseOf(long userId) {
		Match m = matches.get(userId);
		return m == null ? null : m.house();
	}

	public synchronized Long partnerOf(long userId) {
		Match m = matches.get(userId);
		return m == null ? null : m.partner();
	}

	/** 접속이 끊긴 사람의 신청과 연결을 정리하고, 연결이 끊긴 상대를 돌려준다 (없으면 null) */
	public synchronized Long disconnect(long userId) {
		pending.values().removeIf(r -> r.from() == userId || r.to() == userId);
		Match m = matches.remove(userId);
		if (m == null) {
			return null;
		}
		matches.remove(m.partner());
		return m.partner();
	}

	private void expire(long now) {
		for (Iterator<Request> it = pending.values().iterator(); it.hasNext();) {
			if (now - it.next().createdAt() >= REQUEST_TTL_MS) {
				it.remove();
			}
		}
	}
}
