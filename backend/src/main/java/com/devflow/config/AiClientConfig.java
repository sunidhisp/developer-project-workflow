package com.devflow.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;

@Configuration
public class AiClientConfig {

    /** RestClient for the internal AI service with hard connect/read timeouts. */
    @Bean
    RestClient aiRestClient(RestClient.Builder builder, AppProperties props) {
        HttpClient http = HttpClient.newBuilder()
                // Plain HTTP/1.1: the JDK default (HTTP/2) sends an "Upgrade: h2c" header over http://,
                // which uvicorn rejects with 400 "Invalid HTTP request received".
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(props.ai().connectTimeout())
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(props.ai().readTimeout());
        return builder.baseUrl(props.ai().baseUrl())
                .requestFactory(factory)
                .defaultHeader("X-Internal-Api-Key", props.ai().internalApiKey() == null ? "" : props.ai().internalApiKey())
                .build();
    }
}
