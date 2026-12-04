package com.codenova.backend.auth;

import com.codenova.backend.auth.dto.AuthResponse;
import com.codenova.backend.auth.dto.LoginRequest;
import com.codenova.backend.auth.dto.RegisterRequest;
import com.codenova.backend.auth.dto.UpdateProfileRequest;
import com.codenova.backend.auth.dto.UserResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AuthController {

	private final AuthService authService;

	@PostMapping("/auth/register")
	@ResponseStatus(HttpStatus.CREATED)
	public AuthResponse register(@Valid @RequestBody RegisterRequest request) {
		return authService.register(request);
	}

	@PostMapping("/auth/login")
	public AuthResponse login(@Valid @RequestBody LoginRequest request) {
		return authService.login(request);
	}

	@GetMapping("/me")
	public UserResponse me(@AuthenticationPrincipal AuthUser caller) {
		return authService.me(caller);
	}

	@PutMapping("/me")
	public UserResponse updateProfile(@AuthenticationPrincipal AuthUser caller,
			@Valid @RequestBody UpdateProfileRequest request) {
		return authService.updateProfile(caller, request);
	}
}
