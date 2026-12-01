package com.example.orders.vault;   // <- your package

import org.springframework.boot.EnvironmentPostProcessor;          // Spring Boot 4.x
// import org.springframework.boot.env.EnvironmentPostProcessor;   // Spring Boot 3.x: use this instead
import org.springframework.boot.SpringApplication;
import org.springframework.boot.json.JsonParserFactory;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Loads secrets from vault-manager before the application context starts and adds them as the
 * highest-priority property source, so ${DB_PASSWORD} etc. resolve from the vault.
 *
 * Uses only the JDK HTTP client and Spring Boot's own JSON parser, so it works the same on
 * Spring Boot 3.x (Jackson 2) and 4.x (Jackson 3). Only the EnvironmentPostProcessor import differs.
 *
 * Register it in src/main/resources/META-INF/spring.factories:
 *   Boot 4: org.springframework.boot.EnvironmentPostProcessor=com.example.orders.vault.VaultEnvironmentPostProcessor
 *   Boot 3: org.springframework.boot.env.EnvironmentPostProcessor=com.example.orders.vault.VaultEnvironmentPostProcessor
 *
 * Properties:
 *   vault.enabled        default true; false in unit tests and offline work
 *   vault.url            e.g. http://localhost:8085
 *   vault.client-id      e.g. orders-service-dev
 *   vault.client-secret  from env var VAULT_CLIENT_SECRET; never commit it
 *   vault.keys           comma-separated keys to load; empty loads every secret of the app/env
 */
public class VaultEnvironmentPostProcessor implements EnvironmentPostProcessor, Ordered {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment env, SpringApplication application) {
        if (!env.getProperty("vault.enabled", Boolean.class, true)) return;

        String url = env.getRequiredProperty("vault.url");
        String clientId = env.getRequiredProperty("vault.client-id");
        String clientSecret = env.getRequiredProperty("vault.client-secret");
        String keys = env.getProperty("vault.keys", "");

        try {
            String query = keys.isBlank() ? "" : "?keys=" + URLEncoder.encode(keys, StandardCharsets.UTF_8);
            HttpRequest request = HttpRequest.newBuilder(URI.create(url + "/api/v1/secrets" + query))
                    .header("X-Vault-Client-Id", clientId)
                    .header("X-Vault-Client-Secret", clientSecret)
                    .timeout(Duration.ofSeconds(10))
                    .GET().build();
            HttpResponse<String> response;
            try (HttpClient client = HttpClient.newHttpClient()) {
                response = client.send(request, HttpResponse.BodyHandlers.ofString());
            }
            if (response.statusCode() != 200) {
                // The body holds only an error message, never secret values.
                throw new IllegalStateException("Vault returned HTTP " + response.statusCode() + ": " + response.body());
            }

            Map<String, Object> body = JsonParserFactory.getJsonParser().parseMap(response.body());
            List<?> missing = (List<?>) body.getOrDefault("missing", List.of());
            if (!missing.isEmpty()) {
                throw new IllegalStateException("Secrets missing in vault: " + missing);
            }

            Map<String, Object> props = new LinkedHashMap<>();
            ((Map<?, ?>) body.get("secrets")).forEach((k, v) -> props.put(String.valueOf(k), String.valueOf(v)));
            env.getPropertySources().addFirst(new MapPropertySource("vault-manager", props));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while loading secrets from vault-manager", e);
        } catch (IllegalStateException e) {
            throw e;
        } catch (Exception e) {
            // Fail fast: an app that can't get its secrets must not start half-configured.
            throw new IllegalStateException("Could not load secrets from vault-manager at " + url, e);
        }
    }

    @Override
    public int getOrder() {
        // Run after application.yml and env vars are loaded, so vault.* settings are available.
        return Ordered.LOWEST_PRECEDENCE;
    }
}
