package com.xmasvillage.cafe;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

/** 테이블 대화 주제. options 는 밸런스 게임일 때만 (두 선택지). */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record Topic(String id, String cat, int depth, String text, List<String> options) {
}
