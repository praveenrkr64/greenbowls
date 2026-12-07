package com.cloudkitchen.entity;

import jakarta.persistence.*;

import java.time.Instant;

/**
 * A phone number left at the welcome-offer popup, for the kitchen to run promotions with.
 *
 * <p>Deliberately NOT a Customer. A customer is someone who has ordered; this is someone who
 * filled a cart, liked the offer enough to hand over a number, and may never have come back.
 * That gap is the whole point of the record - "gave us a number, never ordered" is the list a
 * promotion is actually aimed at, and it does not exist anywhere else.
 *
 * <p>Only the number is kept. The popup asks for nothing else, so there is nothing else to
 * store: no name, no address, no cart contents.
 *
 * <p>ONE ROW PER NUMBER. Somebody who fills a cart on Monday and again on Friday is one lead,
 * not two - a promotion sent twice to the same person is worse than not sending it.
 */
@Entity
@Table(name = "offer_leads", uniqueConstraints = @UniqueConstraint(columnNames = "phone"))
public class OfferLead {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Digits only, exactly as the popup validated it. */
    @Column(nullable = false, length = 20, unique = true)
    private String phone;

    /** When this number was first given. The consent evidence: when, and by implication where. */
    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    /**
     * The most recent time this number was offered again. Kept because a number given eight
     * months ago and one given yesterday are not equally worth texting, and the first-seen date
     * alone cannot tell them apart once a repeat visit has happened.
     */
    @Column(nullable = false)
    private Instant lastSeenAt = Instant.now();

    /**
     * Where it came from, e.g. "cart-offer". Stored as text so another capture point can be
     * added later without a migration - and so a promotion can be aimed at one of them.
     */
    @Column(nullable = false, length = 40)
    private String source = "cart-offer";

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getLastSeenAt() { return lastSeenAt; }
    public void setLastSeenAt(Instant lastSeenAt) { this.lastSeenAt = lastSeenAt; }

    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }
}
