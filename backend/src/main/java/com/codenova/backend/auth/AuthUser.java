package com.codenova.backend.auth;

import java.security.Principal;

/** The authenticated caller. The principal name is the user id, which WebSocket user destinations rely on. */
public record AuthUser(String id, Role role) implements Principal {

	@Override
	public String getName() {
		return id;
	}
}
