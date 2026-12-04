package com.codenova.backend.auth;

import com.codenova.backend.auth.dto.AuthResponse;
import com.codenova.backend.auth.dto.LoginRequest;
import com.codenova.backend.auth.dto.RegisterRequest;
import com.codenova.backend.auth.dto.UpdateProfileRequest;
import com.codenova.backend.auth.dto.UserResponse;
import com.codenova.backend.common.error.ApiException;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthService {

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final JwtService jwtService;

	public AuthResponse register(RegisterRequest request) {
		String email = normalise(request.email());
		if (userRepository.existsByEmail(email)) {
			throw emailTaken();
		}
		User user = new User();
		user.setName(request.name().trim());
		user.setEmail(email);
		user.setPasswordHash(passwordEncoder.encode(request.password()));
		user.setRole(request.role());
		user.setCreatedAt(Instant.now());
		try {
			user = userRepository.save(user);
		}
		catch (DuplicateKeyException e) {
			// Two registrations with the same email at the same moment: the unique index decides.
			throw emailTaken();
		}
		return new AuthResponse(jwtService.createToken(user), UserResponse.from(user));
	}

	public AuthResponse login(LoginRequest request) {
		User user = userRepository.findByEmail(normalise(request.email()))
				.filter(u -> passwordEncoder.matches(request.password(), u.getPasswordHash()))
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
						"The email or password is incorrect."));
		return new AuthResponse(jwtService.createToken(user), UserResponse.from(user));
	}

	public UserResponse me(AuthUser caller) {
		return UserResponse.from(load(caller));
	}

	public UserResponse updateProfile(AuthUser caller, UpdateProfileRequest request) {
		User user = load(caller);
		user.setName(request.name().trim());
		user.setTitle(request.title());
		user.setPhone(request.phone());
		user.setLinks(request.links() == null ? List.of() : request.links());
		return UserResponse.from(userRepository.save(user));
	}

	public User load(AuthUser caller) {
		// A valid token for a user that no longer exists is treated as not logged in.
		return userRepository.findById(caller.id())
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED", "Please log in to continue."));
	}

	private static String normalise(String email) {
		return email.trim().toLowerCase(Locale.ROOT);
	}

	private static ApiException emailTaken() {
		return ApiException.conflict("EMAIL_TAKEN", "An account with this email already exists.");
	}
}
