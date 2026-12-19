package com.xmasvillage.zone;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * 구역별 방 배정 (서버 메모리, 서버 1대 가정).
 * - 같은 구역에서 번호가 가장 작은, 자리가 남은 방에 배정. 모두 차면 비어 있는 가장 작은 번호로 새 방.
 * - 빈 방은 삭제하되 1번 방은 항상 유지.
 * - 한 세션은 동시에 한 방에만 있다.
 */
@Component
@EnableConfigurationProperties(ZoneProperties.class)
public class RoomManager {

	private static final class Room {
		final int number;
		final Map<String, RoomUser> members = new LinkedHashMap<>();

		Room(int number) {
			this.number = number;
		}
	}

	public record JoinResult(RoomState left, RoomState joined) {
	}

	private final Map<String, Integer> capacity;
	private final Map<String, TreeMap<Integer, Room>> zones = new HashMap<>();
	/** sessionId -> 현재 구역 */
	private final Map<String, String> zoneOf = new HashMap<>();
	/** sessionId -> 현재 방 */
	private final Map<String, Room> roomOf = new HashMap<>();

	public RoomManager(ZoneProperties properties) {
		this.capacity = Map.copyOf(properties.capacity());
		for (String zone : capacity.keySet()) {
			TreeMap<Integer, Room> rooms = new TreeMap<>();
			rooms.put(1, new Room(1));
			zones.put(zone, rooms);
		}
	}

	public boolean isValidZone(String zone) {
		return zone != null && capacity.containsKey(zone);
	}

	/**
	 * 구역에 들어간다. 다른 방에 있었으면 먼저 나온다.
	 * 이미 같은 구역에 있으면 이동하지 않고 현재 방 상태를 돌려준다 (left = null).
	 */
	public synchronized JoinResult join(String zone, RoomUser user) {
		if (!isValidZone(zone)) {
			throw new IllegalArgumentException("unknown zone: " + zone);
		}
		String sessionId = user.sessionId();
		if (zone.equals(zoneOf.get(sessionId))) {
			return new JoinResult(null, snapshot(zone, roomOf.get(sessionId)));
		}
		RoomState left = leaveInternal(sessionId);

		int cap = capacity.get(zone);
		TreeMap<Integer, Room> rooms = zones.get(zone);
		Room target = rooms.values().stream().filter(r -> r.members.size() < cap).findFirst().orElse(null);
		if (target == null) {
			int n = 1;
			while (rooms.containsKey(n)) {
				n++;
			}
			target = new Room(n);
			rooms.put(n, target);
		}
		target.members.put(sessionId, user);
		zoneOf.put(sessionId, zone);
		roomOf.put(sessionId, target);
		return new JoinResult(left, snapshot(zone, target));
	}

	/**
	 * 정해진 번호의 방에 들어간다 (둘만의 집처럼 비공개 방). 방이 없으면 만들고, 정원은 보지 않는다.
	 * 이미 그 방에 있으면 이동하지 않는다 (left = null).
	 */
	public synchronized JoinResult joinRoom(String zone, int number, RoomUser user) {
		if (!isValidZone(zone)) {
			throw new IllegalArgumentException("unknown zone: " + zone);
		}
		String sessionId = user.sessionId();
		Room current = roomOf.get(sessionId);
		if (zone.equals(zoneOf.get(sessionId)) && current != null && current.number == number) {
			return new JoinResult(null, snapshot(zone, current));
		}
		RoomState left = leaveInternal(sessionId);
		Room target = zones.get(zone).computeIfAbsent(number, Room::new);
		target.members.put(sessionId, user);
		zoneOf.put(sessionId, zone);
		roomOf.put(sessionId, target);
		return new JoinResult(left, snapshot(zone, target));
	}

	/** 방에서 나온다. 나온 방의 (남은 사람 기준) 상태를 돌려주고, 방에 없었으면 null. */
	public synchronized RoomState leave(String sessionId) {
		return leaveInternal(sessionId);
	}

	public synchronized RoomState currentRoom(String sessionId) {
		Room room = roomOf.get(sessionId);
		return room == null ? null : snapshot(zoneOf.get(sessionId), room);
	}

	/** 특정 방에 있는 세션 id 목록 (방이 없으면 빈 목록) */
	public synchronized List<String> sessionsIn(String zone, int number) {
		TreeMap<Integer, Room> rooms = zones.get(zone);
		Room room = rooms == null ? null : rooms.get(number);
		return room == null ? List.of() : new ArrayList<>(room.members.keySet());
	}

	private RoomState leaveInternal(String sessionId) {
		Room room = roomOf.remove(sessionId);
		String zone = zoneOf.remove(sessionId);
		if (room == null) {
			return null;
		}
		room.members.remove(sessionId);
		if (room.members.isEmpty() && room.number != 1) {
			zones.get(zone).remove(room.number);
		}
		return snapshot(zone, room);
	}

	private RoomState snapshot(String zone, Room room) {
		return new RoomState(zone, room.number, capacity.get(zone), new ArrayList<>(room.members.values()));
	}
}
