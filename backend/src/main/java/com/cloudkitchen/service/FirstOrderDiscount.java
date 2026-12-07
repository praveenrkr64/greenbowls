package com.cloudkitchen.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * The welcome offer a first-time customer gets, as the kitchen has configured it.
 *
 * <p>A value object rather than four loose settings fields, because the arithmetic and the
 * wording have to agree. The discount reason stored on the order, the figure the checkout page
 * previews and the amount actually taken off are three statements of one rule; splitting the
 * rule across three places is how they come to disagree.
 *
 * <p>Both shapes exist on purpose. A percentage scales with the basket and needs a ceiling so a
 * large first order does not give away the kitchen's margin; a flat amount is easier to
 * advertise and costs the same whatever is ordered.
 */
public record FirstOrderDiscount(
        boolean enabled,
        String type,
        BigDecimal value,
        BigDecimal maxAmount) {

    public static final String PERCENT = "PERCENT";
    public static final String FLAT = "FLAT";

    private static final BigDecimal ONE_HUNDRED = new BigDecimal("100");

    /** What was hard-coded before this became editable: 50% off, capped at Rs 100. */
    public static FirstOrderDiscount legacyDefault() {
        return new FirstOrderDiscount(true, PERCENT, new BigDecimal("50"), ONE_HUNDRED);
    }

    public boolean isFlat() {
        return FLAT.equalsIgnoreCase(type);
    }

    /**
     * How much comes off an order of this size. Zero when the offer is switched off.
     *
     * <p>Never more than the order is worth. A flat Rs 50 welcome offer against a Rs 40 drink
     * would otherwise produce a negative total and a refund the kitchen never agreed to. A
     * percentage cannot do that by construction, which is precisely why the clamp only became
     * necessary once flat amounts did.
     */
    public BigDecimal amountFor(BigDecimal orderTotal) {
        if (!enabled || value == null || value.signum() <= 0
                || orderTotal == null || orderTotal.signum() <= 0) {
            return BigDecimal.ZERO;
        }
        BigDecimal raw;
        if (isFlat()) {
            raw = value;
        } else {
            raw = orderTotal.multiply(value).divide(ONE_HUNDRED, 2, RoundingMode.HALF_UP);
            // The ceiling applies to percentages only - a flat amount is already its own
            // ceiling, and applying both would just be a second, confusing way to set one.
            if (maxAmount != null && maxAmount.signum() > 0) {
                raw = raw.min(maxAmount);
            }
        }
        return raw.min(orderTotal).setScale(2, RoundingMode.HALF_UP);
    }

    /**
     * The line the customer sees on their receipt, e.g. "Welcome offer - Rs 50 off your first
     * order". Generated from the same fields that decide the money, so the receipt cannot
     * promise one thing while the total does another.
     *
     * @param applied what actually came off, which is not always the configured amount: a flat
     *                Rs 500 offer against a Rs 90 basket takes Rs 90. Saying "Rs 500 off" next
     *                to a Rs 90 line would be a contradiction printed on the customer's own
     *                receipt, so a clamped offer describes itself by what it really gave.
     */
    public String describeFor(BigDecimal applied) {
        if (isFlat()) {
            BigDecimal shown = applied != null && applied.compareTo(value) < 0 ? applied : value;
            return "Welcome offer - Rs " + plain(shown) + " off your first order";
        }
        String base = "Welcome offer - " + plain(value) + "% off your first order";
        return maxAmount != null && maxAmount.signum() > 0
                ? base + " (up to Rs " + plain(maxAmount) + ")"
                : base;
    }

    /** "50" rather than "50.00" - this ends up in customer-facing copy. */
    public static String plain(BigDecimal amount) {
        return amount == null ? "0" : amount.stripTrailingZeros().toPlainString();
    }
}
