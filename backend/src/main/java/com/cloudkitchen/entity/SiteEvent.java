package com.cloudkitchen.entity;

import jakarta.persistence.*;

import java.time.Instant;

/**
 * One thing a visitor did on the site: looked at a page, or put something in the cart.
 *
 * <p>DELIBERATELY ANONYMOUS. visitorId is a random identifier the browser generates and keeps in
 * its own storage - it is not a customer, a phone number or an IP address, and nothing here can
 * be traced back to a person. It exists only to tell one browser apart from another so "unique
 * visitors" means something; clearing site data makes a visitor new again, which is the correct
 * trade for not holding personal data.
 */
@Entity
@Table(name = "site_events", indexes = {
        @Index(name = "idx_site_event_created", columnList = "createdAt"),
        @Index(name = "idx_site_event_visitor", columnList = "visitorId")
})
public class SiteEvent {

    public static final String PAGE_VIEW = "PAGE_VIEW";
    public static final String ADD_TO_CART = "ADD_TO_CART";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Random, browser-generated. Not a person. */
    @Column(nullable = false, length = 64)
    private String visitorId;

    /** PAGE_VIEW or ADD_TO_CART. Text rather than an enum so a new event needs no migration. */
    @Column(nullable = false, length = 32)
    private String eventType;

    /** Which page, for a page view. */
    @Column(length = 300)
    private String path;

    /** Which dish, for an add to cart - the name as shown, so it survives the item being edited. */
    @Column(length = 200)
    private String itemName;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getVisitorId() { return visitorId; }
    public void setVisitorId(String visitorId) { this.visitorId = visitorId; }

    public String getEventType() { return eventType; }
    public void setEventType(String eventType) { this.eventType = eventType; }

    public String getPath() { return path; }
    public void setPath(String path) { this.path = path; }

    public String getItemName() { return itemName; }
    public void setItemName(String itemName) { this.itemName = itemName; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
