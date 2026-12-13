package com.credbridge.scoring;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Duration;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

/** Backend-to-scoring-service calls. The browser never talks to the Python service. */
@Component
public class ScoringClient {
    private final RestClient http;
    private final RecordsRepository records;

    public ScoringClient(@Value("${credbridge.scoring.url}") String baseUrl, RecordsRepository records) {
        var factory = new SimpleClientHttpRequestFactory();
        // Generous limits: on a free host the scoring service may be waking from sleep.
        factory.setConnectTimeout(Duration.ofSeconds(15));
        factory.setReadTimeout(Duration.ofSeconds(90));
        this.http = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
        this.records = records;
    }

    public JsonNode score(UUID smeId) {
        return post("/score", records.load(smeId));
    }

    public JsonNode fraud(UUID smeId) {
        return post("/fraud", records.load(smeId));
    }

    public JsonNode fraud(SmeRecords loaded) {
        return post("/fraud", loaded);
    }

    /** True when the scoring service answers its health check. */
    public boolean healthy() {
        try {
            JsonNode r = http.get().uri("/health").retrieve().body(JsonNode.class);
            return r != null && "ok".equals(r.path("status").asText());
        } catch (RestClientException e) {
            return false;
        }
    }

    private JsonNode post(String path, SmeRecords body) {
        try {
            return http.post().uri(path).body(body.toPayload()).retrieve().body(JsonNode.class);
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "The scoring service is unreachable. Start it with: cd scoring && python -m uvicorn main:app --port 8000");
        }
    }
}
