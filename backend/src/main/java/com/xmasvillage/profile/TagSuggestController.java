package com.xmasvillage.profile;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class TagSuggestController {

	private final TagSuggester suggester;

	public TagSuggestController(TagSuggester suggester) {
		this.suggester = suggester;
	}

	@PostMapping("/api/profile/suggest-tags")
	public TagSuggestResponse suggest(@RequestBody TagSuggestRequest request) {
		return suggester.suggest(request);
	}
}
