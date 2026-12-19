package com.xmasvillage.zone;

import java.util.Map;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** app.zones.capacity: 구역 이름 -> 방 정원 */
@ConfigurationProperties(prefix = "app.zones")
public record ZoneProperties(Map<String, Integer> capacity) {
}
