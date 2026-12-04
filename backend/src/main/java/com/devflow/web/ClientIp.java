package com.devflow.web;

import jakarta.servlet.http.HttpServletRequest;

final class ClientIp {

    private ClientIp() {
    }

    /**
     * The remote address as resolved by Tomcat. With server.forward-headers-strategy=native, Tomcat only
     * honours X-Forwarded-For from trusted (private-network) proxies, so clients cannot spoof it.
     */
    static String of(HttpServletRequest request) {
        return request.getRemoteAddr();
    }
}
