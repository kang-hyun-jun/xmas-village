package com.xmasvillage.config;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** app.cors.allowed-origins (CORS_ORIGINS 환경 변수, 쉼표 구분) */
@ConfigurationProperties(prefix = "app.cors")
public record CorsProperties(List<String> allowedOrigins) {
}
