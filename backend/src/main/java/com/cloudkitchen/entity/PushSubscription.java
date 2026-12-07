package com.cloudkitchen.entity;

import jakarta.persistence.*;

import java.time.Instant;

// A browser's permission slip for push notifications, stored per ORDER.
//
// Per-order rather than per-customer on purpose. The customer has no login, so the only
// stable identifier is a phone number they type in — and a subscription belongs to a
// browser, not a person. Someone who orders from their phone and later from a laptop has
// two subscriptions, and each should only be told about the order it was created for.
// Keying on the order also means a subscription becomes irrelevant the moment that order is
// delivered, which is what makes cleanup straightforward.
@Entity
@Table(name = "push_subscriptions",
       indexes = @Index(name = "idx_push_order", columnList = "order_id"))
public class PushSubscription {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;

    // The push service URL the browser gave us (FCM, Mozilla, WNS...). Long because these
    // are opaque and vendor-controlled; 500 is comfortably above what browsers emit today
    // but this is exactly the field that would silently truncate if sized meanly.
    @Column(nullable = false, length = 1000)
    private String endpoint;

    // The two halves of the encryption material. Without both, a push can be signed but not
    // encrypted, and the browser drops it.
    @Column(nullable = false, length = 255)
    private String p256dh;

    @Column(nullable = false, length = 255)
    private String auth;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    // When the last push for this subscription actually went out. Informational now that the
    // customer is told about every status, rather than the one-shot guard it used to be.
    private Instant notifiedAt;

    // The status this subscription has already announced. The customer now follows the order
    // through confirmed -> preparing -> on the way -> delivered, so "have we notified at all"
    // is no longer the right question; "have we already announced THIS status" is. An admin who
    // re-saves the same status, or two devices subscribed to one order, must not buzz twice.
    //
    // Nullable, with no default: Hibernate's ddl-auto=update cannot add a NOT NULL column to a
    // table that already has rows, and existing subscriptions genuinely have no answer here.
    @Column(length = 32)
    private String lastNotifiedStatus;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Order getOrder() { return order; }
    public void setOrder(Order order) { this.order = order; }

    public String getEndpoint() { return endpoint; }
    public void setEndpoint(String endpoint) { this.endpoint = endpoint; }

    public String getP256dh() { return p256dh; }
    public void setP256dh(String p256dh) { this.p256dh = p256dh; }

    public String getAuth() { return auth; }
    public void setAuth(String auth) { this.auth = auth; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getNotifiedAt() { return notifiedAt; }
    public void setNotifiedAt(Instant notifiedAt) { this.notifiedAt = notifiedAt; }

    public String getLastNotifiedStatus() { return lastNotifiedStatus; }
    public void setLastNotifiedStatus(String lastNotifiedStatus) { this.lastNotifiedStatus = lastNotifiedStatus; }
}
