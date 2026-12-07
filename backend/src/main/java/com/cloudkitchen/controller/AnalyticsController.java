package com.cloudkitchen.controller;

import com.cloudkitchen.dto.AnalyticsSummaryDto;
import com.cloudkitchen.dto.SiteEventRequest;
import com.cloudkitchen.service.AnalyticsService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;

/**
 * Recording an event is PUBLIC - it comes from the customer's browser. Reading the numbers is
 * admin-only.
 */
@RestController
@RequestMapping("/api")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    @Value("${app.admin.api-key:1234}")
    private String adminApiKey;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    private void requireAdmin(String providedKey) {
        if (adminApiKey.isBlank() || !adminApiKey.equals(providedKey)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Admin key missing or invalid");
        }
    }

    /** 204 rather than a body: the browser has nothing to do with the answer. */
    @PostMapping("/events")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void record(@Valid @RequestBody SiteEventRequest request) {
        analyticsService.record(request);
    }

    @GetMapping("/admin/analytics")
    public AnalyticsSummaryDto summary(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestHeader(value = "X-Admin-Key", required = false) String adminKey) {
        requireAdmin(adminKey);
        return analyticsService.summary(from, to);
    }

    @DeleteMapping("/admin/analytics")
    public String purge(@RequestParam(defaultValue = "90") int olderThanDays,
                        @RequestHeader(value = "X-Admin-Key", required = false) String adminKey) {
        requireAdmin(adminKey);
        return analyticsService.purgeOlderThan(olderThanDays) + " event(s) removed";
    }
}
