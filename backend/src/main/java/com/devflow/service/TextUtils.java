package com.devflow.service;

/** Small string helpers shared by services. */
public final class TextUtils {

    private TextUtils() {
    }

    /** Escapes LIKE wildcards so user search text is matched literally (escape character is '!'). */
    public static String escapeLike(String input) {
        if (input == null) {
            return "";
        }
        return input.trim().toLowerCase()
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_");
    }

    public static String trimToNull(String s) {
        if (s == null) {
            return null;
        }
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }
}
