package com.credbridge.config;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.stream.Collectors;
import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Builds the pool from a single DATABASE_URL in the standard
 * postgresql://user:password@host/db?sslmode=require form, which is what Neon,
 * Supabase and Render all hand out. The default points at the local
 * docker-compose Postgres.
 */
@Configuration
public class DataSourceConfig {

    @Bean
    public DataSource dataSource(
            @Value("${DATABASE_URL:postgresql://credbridge:credbridge@localhost:5432/credbridge}") String databaseUrl) {
        URI uri = URI.create(databaseUrl.replaceFirst("^postgres://", "postgresql://"));
        if (uri.getHost() == null || uri.getUserInfo() == null) {
            throw new IllegalStateException(
                    "DATABASE_URL must look like postgresql://user:password@host/dbname?sslmode=require");
        }
        String[] userInfo = uri.getUserInfo().split(":", 2);
        StringBuilder jdbc = new StringBuilder("jdbc:postgresql://").append(uri.getHost());
        if (uri.getPort() > 0) {
            jdbc.append(':').append(uri.getPort());
        }
        jdbc.append(uri.getPath());
        String query = uri.getRawQuery();
        if (query != null) {
            // pgjdbc has no use for libpq-only options that Neon appends.
            query = Arrays.stream(query.split("&"))
                    .filter(p -> !p.startsWith("channel_binding="))
                    .collect(Collectors.joining("&"));
            if (!query.isEmpty()) {
                jdbc.append('?').append(query);
            }
        }

        HikariConfig cfg = new HikariConfig();
        // Batched inserts (the seed loader) become one multi-row insert per batch instead of one round trip per row.
        String url = jdbc.toString();
        url += (url.contains("?") ? "&" : "?") + "reWriteBatchedInserts=true";
        cfg.setJdbcUrl(url);
        cfg.setUsername(decode(userInfo[0]));
        cfg.setPassword(userInfo.length > 1 ? decode(userInfo[1]) : "");
        cfg.setMaximumPoolSize(5);
        // Neon suspends idle computes and drops idle connections; recycle before that.
        cfg.setMaxLifetime(300_000);
        cfg.setConnectionTimeout(30_000);
        return new HikariDataSource(cfg);
    }

    private static String decode(String s) {
        return URLDecoder.decode(s, StandardCharsets.UTF_8);
    }
}
