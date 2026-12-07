package com.cloudkitchen.service;

import com.cloudkitchen.dto.AnalyticsSummaryDto;
import com.cloudkitchen.dto.SiteEventRequest;
import com.cloudkitchen.entity.SiteEvent;
import com.cloudkitchen.repository.OrderRepository;
import com.cloudkitchen.repository.SiteEventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;

/**
 * Site traffic: how many distinct browsers visited, and how often something went into a cart.
 *
 * <p>Counts browsers, not people - see {@link SiteEvent}. Nothing here identifies anyone, so the
 * numbers are a measure of interest rather than a customer list.
 */
@Service
public class AnalyticsService {

    private static final Logger log = LoggerFactory.getLogger(AnalyticsService.class);

    /** Only events we actually chart; anything else is dropped rather than stored for ever. */
    private static final Set<String> ALLOWED = Set.of(SiteEvent.PAGE_VIEW, SiteEvent.ADD_TO_CART);

    /** The kitchen's own day boundary, so "today" means today here, not in UTC. */
    private static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");

    private final SiteEventRepository eventRepository;
    private final OrderRepository orderRepository;

    public AnalyticsService(SiteEventRepository eventRepository, OrderRepository orderRepository) {
        this.eventRepository = eventRepository;
        this.orderRepository = orderRepository;
    }

    /**
     * Records one event. Never throws: a tracking failure must not break the page the customer
     * is actually using.
     */
    @Transactional
    public void record(SiteEventRequest request) {
        try {
            String type = request.getEventType() == null ? "" : request.getEventType().trim().toUpperCase();
            if (!ALLOWED.contains(type)) {
                return;
            }
            SiteEvent event = new SiteEvent();
            event.setVisitorId(request.getVisitorId().trim());
            event.setEventType(type);
            event.setPath(trim(request.getPath(), 300));
            event.setItemName(trim(request.getItemName(), 200));
            eventRepository.save(event);
        } catch (Exception e) {
            log.warn("Could not record site event: {}", e.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public AnalyticsSummaryDto summary(LocalDate from, LocalDate to) {
        LocalDate start = from != null ? from : LocalDate.now(ZONE).minusDays(29);
        LocalDate endInclusive = to != null ? to : LocalDate.now(ZONE);
        // The range is half-open internally so "to" counts the whole of that day.
        Instant startAt = start.atStartOfDay(ZONE).toInstant();
        Instant endAt = endInclusive.plusDays(1).atStartOfDay(ZONE).toInstant();

        List<AnalyticsSummaryDto.ItemCount> topItems = eventRepository.topAddedItems(startAt, endAt).stream()
                .limit(10)
                .map(row -> new AnalyticsSummaryDto.ItemCount((String) row[0], ((Number) row[1]).longValue()))
                .toList();

        List<AnalyticsSummaryDto.DayCount> perDay = eventRepository.uniqueVisitorsPerDay(startAt, endAt).stream()
                .limit(30)
                .map(row -> new AnalyticsSummaryDto.DayCount(
                        row[0] instanceof Date d ? d.toLocalDate().toString() : String.valueOf(row[0]),
                        ((Number) row[1]).longValue()))
                .toList();

        return new AnalyticsSummaryDto(
                start.toString(),
                endInclusive.toString(),
                eventRepository.countUniqueVisitors(startAt, endAt),
                eventRepository.countByType(SiteEvent.PAGE_VIEW, startAt, endAt),
                eventRepository.countByType(SiteEvent.ADD_TO_CART, startAt, endAt),
                eventRepository.countUniqueVisitorsByType(SiteEvent.ADD_TO_CART, startAt, endAt),
                orderRepository.countByCreatedAtBetween(startAt, endAt),
                topItems,
                perDay);
    }

    /** Drops events older than the given number of days. Admin-triggered housekeeping. */
    @Transactional
    public long purgeOlderThan(int days) {
        return eventRepository.deleteByCreatedAtBefore(Instant.now().minusSeconds((long) days * 86_400));
    }

    private static String trim(String value, int max) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() > max ? trimmed.substring(0, max) : trimmed;
    }
}
