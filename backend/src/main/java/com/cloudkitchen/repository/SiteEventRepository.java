package com.cloudkitchen.repository;

import com.cloudkitchen.entity.SiteEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface SiteEventRepository extends JpaRepository<SiteEvent, Long> {

    @Query("select count(distinct e.visitorId) from SiteEvent e where e.createdAt >= :from and e.createdAt < :to")
    long countUniqueVisitors(@Param("from") Instant from, @Param("to") Instant to);

    @Query("select count(e) from SiteEvent e where e.eventType = :type and e.createdAt >= :from and e.createdAt < :to")
    long countByType(@Param("type") String type, @Param("from") Instant from, @Param("to") Instant to);

    @Query("select count(distinct e.visitorId) from SiteEvent e where e.eventType = :type and e.createdAt >= :from and e.createdAt < :to")
    long countUniqueVisitorsByType(@Param("type") String type, @Param("from") Instant from, @Param("to") Instant to);

    /** Most-added dishes: [itemName, timesAdded], busiest first. */
    @Query("""
            select e.itemName, count(e) from SiteEvent e
            where e.eventType = 'ADD_TO_CART' and e.itemName is not null
              and e.createdAt >= :from and e.createdAt < :to
            group by e.itemName order by count(e) desc
            """)
    List<Object[]> topAddedItems(@Param("from") Instant from, @Param("to") Instant to);

    /** Visitors per day, for the little trend list. */
    @Query(value = """
            select cast(created_at as date) as d, count(distinct visitor_id)
            from site_events where created_at >= :from and created_at < :to
            group by cast(created_at as date) order by d desc
            """, nativeQuery = true)
    List<Object[]> uniqueVisitorsPerDay(@Param("from") Instant from, @Param("to") Instant to);

    /** Housekeeping: these rows accumulate forever otherwise. */
    long deleteByCreatedAtBefore(Instant cutoff);
}
