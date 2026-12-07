package com.example.backend_instagram.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;

class SecurityConfigurationTest {

  private final SecurityConfiguration configuration = new SecurityConfiguration();
  private final BearerTokenResolver resolver = configuration.bearerTokenResolver();

  @Test
  void ignoresBearerTokenOnPublicAuthAndHealthEndpoints() {
    String[] publicPaths = {
      "/api/v1/auth/login",
      "/api/v1/auth/register",
      "/api/v1/auth/refresh",
      "/actuator/health",
      "/actuator/health/readiness",
      "/ws/info",
      "/ws-native",
    };

    for (String path : publicPaths) {
      MockHttpServletRequest request = new MockHttpServletRequest("POST", path);
      request.setServletPath(path);
      request.addHeader("Authorization", "Bearer stale.legacy.token");

      assertThat(resolver.resolve(request))
        .as("Public path %s should ignore stale Authorization Bearer header", path)
        .isNull();
    }
  }

  @Test
  void resolvesBearerTokenOnProtectedEndpointsIncludingLogoutAndAccount() {
    String[] protectedPaths = {
      "/api/v1/auth/logout",
      "/api/v1/auth/account",
      "/api/v1/posts",
      "/api/v1/admin/users",
    };

    for (String path : protectedPaths) {
      MockHttpServletRequest request = new MockHttpServletRequest("GET", path);
      request.setServletPath(path);
      request.addHeader("Authorization", "Bearer valid.access.token");

      assertThat(resolver.resolve(request))
        .as("Protected path %s should still extract Authorization Bearer header", path)
        .isEqualTo("valid.access.token");
    }
  }
}
