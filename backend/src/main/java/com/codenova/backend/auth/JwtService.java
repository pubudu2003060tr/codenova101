package com.codenova.backend.auth;

import com.codenova.backend.common.config.AppProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;
import javax.crypto.SecretKey;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

	private final SecretKey key;
	private final Duration expiry;

	public JwtService(AppProperties properties) {
		this.key = Keys.hmacShaKeyFor(properties.jwt().secret().getBytes(StandardCharsets.UTF_8));
		this.expiry = Duration.ofMinutes(properties.jwt().expiryMinutes());
	}

	public String createToken(User user) {
		Instant now = Instant.now();
		return Jwts.builder()
				.subject(user.getId())
				.claim("role", user.getRole().name())
				.issuedAt(Date.from(now))
				.expiration(Date.from(now.plus(expiry)))
				.signWith(key)
				.compact();
	}

	/** Returns the caller for a valid, unexpired token; empty for anything else. */
	public Optional<AuthUser> parse(String token) {
		try {
			Claims claims = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
			return Optional.of(new AuthUser(claims.getSubject(), Role.valueOf(claims.get("role", String.class))));
		}
		catch (JwtException | IllegalArgumentException e) {
			return Optional.empty();
		}
	}

	/** Reads "Bearer <token>". */
	public Optional<AuthUser> parseHeader(String header) {
		if (header == null || !header.startsWith("Bearer ")) {
			return Optional.empty();
		}
		return parse(header.substring(7).trim());
	}
}
