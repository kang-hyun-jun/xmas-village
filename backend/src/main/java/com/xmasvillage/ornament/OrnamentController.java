package com.xmasvillage.ornament;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.xmasvillage.guest.Guest;
import com.xmasvillage.guest.GuestService;
import com.xmasvillage.ws.SessionRegistry;

@RestController
public class OrnamentController {

	private final OrnamentService ornamentService;
	private final GuestService guestService;
	private final SessionRegistry sessionRegistry;

	public OrnamentController(OrnamentService ornamentService, GuestService guestService,
			SessionRegistry sessionRegistry) {
		this.ornamentService = ornamentService;
		this.guestService = guestService;
		this.sessionRegistry = sessionRegistry;
	}

	@GetMapping("/api/ornaments")
	public List<OrnamentResponse> list() {
		return ornamentService.findAll();
	}

	@PostMapping("/api/ornaments")
	@ResponseStatus(HttpStatus.CREATED)
	public OrnamentResponse create(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@RequestBody CreateOrnamentRequest request) {
		Guest guest = guestService.authenticate(authorization);
		OrnamentResponse created = ornamentService.create(guest, request);
		// 저장(커밋) 후 모든 접속자에게 알림 (방과 무관)
		sessionRegistry.broadcastAll(Map.of("type", "ornament_added", "ornament", created));
		return created;
	}
}
