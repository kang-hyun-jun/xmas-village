package com.xmasvillage.guest;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class GuestController {

	private final GuestService guestService;

	public GuestController(GuestService guestService) {
		this.guestService = guestService;
	}

	@PostMapping("/api/guests")
	public GuestResponse create(@RequestBody CreateGuestRequest request) {
		return guestService.create(request);
	}
}
