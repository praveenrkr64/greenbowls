package com.cloudkitchen.dto;

import java.time.LocalDate;
import java.time.LocalTime;

// What the CUSTOMER sees at checkout. Carries `available` and `soldOut` rather than a raw
// order count: how full a slot is, is the kitchen's business, not the customer's.
public record DeliverySlotDto(
        Long id,
        String label,
        // Which DAY this offer is for. The windows repeat daily, so "07:00 - 07:30" on its own
        // is ambiguous once the list can roll over to tomorrow - a customer ordering at 22:00
        // has to be told the bowl arrives tomorrow morning, not in nine hours' time today.
        LocalDate deliveryDate,
        LocalTime startTime,
        LocalTime endTime,
        boolean available,
        boolean soldOut,
        String unavailableReason) {
}
