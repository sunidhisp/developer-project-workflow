package com.devflow.service;

/**
 * Pure functions for fractional Kanban ordering. A card's position is a double; dropping a card
 * between two others gives it the midpoint, so only the moved card is written to the database.
 */
public final class BoardPositioning {

    public static final double GAP = 1000.0;
    /** Below this gap between neighbours we renumber the whole column. */
    public static final double MIN_GAP = 1e-6;

    private BoardPositioning() {
    }

    /**
     * @param above position of the card that will sit directly above, or null if dropping at the top
     * @param below position of the card that will sit directly below, or null if dropping at the bottom
     * @param columnMax highest position currently in the column (used when both neighbours are null)
     */
    public static double between(Double above, Double below, double columnMax) {
        if (above == null && below == null) {
            return columnMax + GAP;
        }
        if (above == null) {
            return below - GAP;
        }
        if (below == null) {
            return above + GAP;
        }
        return (above + below) / 2.0;
    }

    public static boolean needsRebalance(Double above, Double below) {
        return above != null && below != null && (below - above) < MIN_GAP;
    }
}
