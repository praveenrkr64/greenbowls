package com.cloudkitchen.dto;

import java.time.Instant;

/**
 * One captured number, as the admin list shows it.
 *
 * @param hasOrdered whether this number has since placed an order. Derived at read time rather
 *                   than stored, so it cannot go stale: the promotion worth running is to the
 *                   ones where this is false, and a flag that quietly lagged behind reality
 *                   would send "come try us" to a regular.
 */
public record OfferLeadDto(
        Long id,
        String phone,
        Instant createdAt,
        Instant lastSeenAt,
        String source,
        boolean hasOrdered) {
}
