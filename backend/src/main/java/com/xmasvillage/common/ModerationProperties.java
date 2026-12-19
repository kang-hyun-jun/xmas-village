package com.xmasvillage.common;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** app.moderation.banned-words */
@ConfigurationProperties(prefix = "app.moderation")
public record ModerationProperties(List<String> bannedWords) {
}
