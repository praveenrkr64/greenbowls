package com.cloudkitchen.dto;

import java.util.List;

/**
 * The admin's traffic summary for a date range.
 *
 * @param uniqueVisitors        distinct browsers seen
 * @param pageViews             total pages looked at
 * @param addToCartEvents       times something was put in a cart
 * @param visitorsWhoAddedToCart distinct browsers that added at least once
 * @param ordersPlaced          orders actually placed in the same window, for context
 */
public record AnalyticsSummaryDto(
        String from,
        String to,
        long uniqueVisitors,
        long pageViews,
        long addToCartEvents,
        long visitorsWhoAddedToCart,
        long ordersPlaced,
        List<ItemCount> topAddedItems,
        List<DayCount> visitorsPerDay) {

    public record ItemCount(String name, long count) {}
    public record DayCount(String day, long uniqueVisitors) {}
}
