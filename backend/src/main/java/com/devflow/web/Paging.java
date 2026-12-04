package com.devflow.web;

/** Clamp paging params so a client cannot request page -1 or 1,000,000 rows. */
final class Paging {

    static final int MAX_SIZE = 100;

    private Paging() {
    }

    static int page(int page) {
        return Math.max(page, 0);
    }

    static int size(int size) {
        return Math.min(Math.max(size, 1), MAX_SIZE);
    }
}
