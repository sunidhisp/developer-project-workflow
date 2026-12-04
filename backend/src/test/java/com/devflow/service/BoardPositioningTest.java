package com.devflow.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class BoardPositioningTest {

    @Test
    void emptyColumnGoesAfterMax() {
        assertThat(BoardPositioning.between(null, null, 0)).isEqualTo(1000.0);
        assertThat(BoardPositioning.between(null, null, 5000)).isEqualTo(6000.0);
    }

    @Test
    void dropAtTopGoesAboveFirstCard() {
        assertThat(BoardPositioning.between(null, 1000.0, 3000)).isEqualTo(0.0);
    }

    @Test
    void dropAtBottomGoesBelowLastCard() {
        assertThat(BoardPositioning.between(3000.0, null, 3000)).isEqualTo(4000.0);
    }

    @Test
    void dropBetweenTakesMidpoint() {
        assertThat(BoardPositioning.between(1000.0, 2000.0, 3000)).isEqualTo(1500.0);
    }

    @Test
    void tinyGapNeedsRebalance() {
        assertThat(BoardPositioning.needsRebalance(1.0, 1.0 + 1e-9)).isTrue();
        assertThat(BoardPositioning.needsRebalance(1.0, 2.0)).isFalse();
        assertThat(BoardPositioning.needsRebalance(null, 2.0)).isFalse();
    }
}
