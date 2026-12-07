package com.cloudkitchen.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;

// Single site-wide row (always id=1) - the restaurant's display name, contact phone,
// and an optional raw CSS style string applied to the name on the customer menu page.
@Entity
@Table(name = "restaurant_settings")
public class RestaurantSettings {

    public static final Long SINGLETON_ID = 1L;

    @Id
    private Long id = SINGLETON_ID;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String phone;

    // Raw CSS declarations, e.g. "color: #ff6b35; font-style: italic;" - applied
    // inline to the restaurant name on the customer menu page.
    @Column(length = 500)
    private String nameStyle;

    // The line shown under the name, e.g. "Build your bowl...". Null means use the
    // hardcoded default copy. If heroImageUrl is set, the hero image is shown
    // instead of this text on the customer menu page.
    @Column(length = 300)
    private String tagline;

    @Column(length = 500)
    private String taglineStyle;

    // Optional hero image - when set, replaces the tagline text in the hero section.
    @Column(length = 1000)
    private String heroImageUrl;

    // The small uppercase eyebrow line above the hero headline, e.g.
    // "Fresh - High-protein - Made to order". Null means use the hardcoded default.
    @Column(length = 200)
    private String eyebrowText;

    @Column(length = 500)
    private String eyebrowStyle;

    // Whether to show the "High Protein / 100% Natural / No Preservatives" badge row
    // below the hero image/tagline. Nullable in the DB, same as the other optional
    // settings above - null means hidden (the default), only shown once an admin
    // explicitly turns it on.
    private Boolean showFeatureBadges;

    // Comma-separated badge labels, e.g. "High Protein, 100% Natural, No
    // Preservatives" - null means use the hardcoded default copy, same pattern as
    // tagline/eyebrowText above.
    @Column(length = 300)
    private String featureBadgesText;

    // Where "new order" and "order delivered" notification emails go. Deliberately
    // never exposed via the public RestaurantInfoDto (unlike every other field above) -
    // this is the one setting that must stay admin-only, see RestaurantSettingsAdminDto.
    @Column(length = 200)
    private String adminEmail;

    // The "20 minute delivery" switch. When off, checkout offers only the configured slots;
    // when on, an Express option appears alongside them and bypasses slot selection.
    private Boolean expressDeliveryEnabled;

    // Shown next to the express option so the promise can change without a deploy.
    private Integer expressDeliveryMinutes;

    // How long each banner image is held before the slider advances, in milliseconds.
    // Nullable on purpose: a NOT NULL column cannot be added to an already-populated table by
    // ddl-auto=update (that is what broke the express_delivery migration), and null simply means
    // "use the default" - see RestaurantSettingsService.DEFAULT_HERO_ROTATION_MS.
    private Integer heroRotationMs;

    // The kitchen's own story, shown on /about behind the "Who we are" button. Free text the
    // owner writes; blank means the button is not shown at all, rather than linking to an empty
    // page. Nullable and generously sized - it is prose, not a label.
    @Column(length = 4000)
    private String aboutUs;

    // --- SMTP, configurable from the admin panel ---
    //
    // These live here rather than only in environment variables because changing an env var
    // means shell access to the server, and a home IP that rotates makes that unreliable. All
    // nullable: they are added to an already-populated table, and empty simply means "fall back
    // to whatever the deployment configured".
    @Column(length = 200)
    private String mailHost;

    private Integer mailPort;

    @Column(length = 200)
    private String mailUsername;

    /** A Gmail App Password, not an account password - revocable on its own. Never returned by the API. */
    @Column(length = 400)
    private String mailPassword;

    @Column(length = 200)
    private String mailFrom;

    // Shown in the confirm-order dialog, above the cart total. Configurable because what the
    // kitchen wants to promise at that moment ("we will call to confirm", payment terms,
    // cut-off times) changes without warning and should not need a deploy.
    @Column(length = 500)
    private String orderConfirmMessage;

    // The welcome popup a first-time visitor sees. Every part is editable because a promotion is
    // exactly the kind of thing that changes on a Friday afternoon - the discount, the wording,
    // or simply switching it off when the offer ends - and none of that should need a deploy.
    //
    // Boolean rather than boolean, nullable with no default: ddl-auto=update cannot add a NOT
    // NULL column to a table that already has a row. Null is read as ON, so the popup keeps
    // working exactly as it does today until someone deliberately turns it off.
    private Boolean welcomePopupEnabled;

    @Column(length = 100)
    private String welcomePopupHeadline;

    @Column(length = 200)
    private String welcomePopupSubtext;

    @Column(length = 400)
    private String welcomePopupBody;

    @Column(length = 60)
    private String welcomePopupButtonLabel;

    // How few windows today has to be down to before tomorrow's are shown alongside them.
    // Editable because it is a judgement about the kitchen's own evening, not a constant: how
    // late a customer will still order, and how willing the kitchen is to take tomorrow's
    // orders early, are things only the kitchen knows and may want to change by the season.
    //
    // Nullable, like every column added after this table had a row: null reads as 2, which is
    // what was hard-coded when this became configurable.
    private Integer nextDaySlotsThreshold;

    // The welcome offer actually GRANTED to a first-time phone number - as opposed to the
    // popup above, which only advertises it. "50% up to Rs 100" and "flat Rs 50" are the same
    // promotion with different arithmetic, and switching between them should not need a deploy.
    //
    // Nullable with no default, like every column added after this table had a row in it:
    // ddl-auto=update cannot add NOT NULL to a populated table. Null reads as the offer that
    // was hard-coded before this screen existed - 50% off, capped at Rs 100 - so a kitchen
    // that never opens the screen sees no change.
    private Boolean firstOrderDiscountEnabled;

    /** PERCENT or FLAT. Null reads as PERCENT. */
    @Column(length = 20)
    private String firstOrderDiscountType;

    /** 50 means "50%" for PERCENT and "Rs 50" for FLAT. Null reads as 50. */
    @Column(precision = 10, scale = 2)
    private BigDecimal firstOrderDiscountValue;

    /** The ceiling on a PERCENT discount. Meaningless for FLAT, which is already a ceiling. */
    @Column(precision = 10, scale = 2)
    private BigDecimal firstOrderDiscountMaxAmount;

    // A second, ALWAYS-SHOWN notice: a running promotion, or "closed today". Separate from the
    // welcome popup because the two answer different questions - the welcome offer is a
    // one-time greeting for a first-time visitor, this is a standing message everyone needs on
    // every visit. Sharing one popup between them would mean choosing which rule to break.
    private Boolean noticePopupEnabled;

    @Column(length = 100)
    private String noticePopupHeadline;

    @Column(length = 200)
    private String noticePopupSubtext;

    @Column(length = 400)
    private String noticePopupBody;

    @Column(length = 60)
    private String noticePopupButtonLabel;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public String getNameStyle() { return nameStyle; }
    public void setNameStyle(String nameStyle) { this.nameStyle = nameStyle; }

    public String getTagline() { return tagline; }
    public void setTagline(String tagline) { this.tagline = tagline; }

    public String getTaglineStyle() { return taglineStyle; }
    public void setTaglineStyle(String taglineStyle) { this.taglineStyle = taglineStyle; }

    public String getHeroImageUrl() { return heroImageUrl; }
    public void setHeroImageUrl(String heroImageUrl) { this.heroImageUrl = heroImageUrl; }

    public String getEyebrowText() { return eyebrowText; }
    public void setEyebrowText(String eyebrowText) { this.eyebrowText = eyebrowText; }

    public String getEyebrowStyle() { return eyebrowStyle; }
    public void setEyebrowStyle(String eyebrowStyle) { this.eyebrowStyle = eyebrowStyle; }

    public Boolean getShowFeatureBadges() { return showFeatureBadges; }
    public void setShowFeatureBadges(Boolean showFeatureBadges) { this.showFeatureBadges = showFeatureBadges; }

    public String getFeatureBadgesText() { return featureBadgesText; }
    public void setFeatureBadgesText(String featureBadgesText) { this.featureBadgesText = featureBadgesText; }

    public String getAdminEmail() { return adminEmail; }
    public void setAdminEmail(String adminEmail) { this.adminEmail = adminEmail; }

    public Boolean getExpressDeliveryEnabled() { return expressDeliveryEnabled; }
    public void setExpressDeliveryEnabled(Boolean expressDeliveryEnabled) { this.expressDeliveryEnabled = expressDeliveryEnabled; }

    public Integer getExpressDeliveryMinutes() { return expressDeliveryMinutes; }
    public void setExpressDeliveryMinutes(Integer expressDeliveryMinutes) { this.expressDeliveryMinutes = expressDeliveryMinutes; }

    public Integer getHeroRotationMs() { return heroRotationMs; }
    public void setHeroRotationMs(Integer heroRotationMs) { this.heroRotationMs = heroRotationMs; }

    public String getAboutUs() { return aboutUs; }
    public void setAboutUs(String aboutUs) { this.aboutUs = aboutUs; }

    public String getMailHost() { return mailHost; }
    public void setMailHost(String mailHost) { this.mailHost = mailHost; }

    public Integer getMailPort() { return mailPort; }
    public void setMailPort(Integer mailPort) { this.mailPort = mailPort; }

    public String getMailUsername() { return mailUsername; }
    public void setMailUsername(String mailUsername) { this.mailUsername = mailUsername; }

    public String getMailPassword() { return mailPassword; }
    public void setMailPassword(String mailPassword) { this.mailPassword = mailPassword; }

    public String getMailFrom() { return mailFrom; }
    public void setMailFrom(String mailFrom) { this.mailFrom = mailFrom; }

    public String getOrderConfirmMessage() { return orderConfirmMessage; }
    public void setOrderConfirmMessage(String orderConfirmMessage) { this.orderConfirmMessage = orderConfirmMessage; }

    public Boolean getWelcomePopupEnabled() { return welcomePopupEnabled; }
    public void setWelcomePopupEnabled(Boolean welcomePopupEnabled) { this.welcomePopupEnabled = welcomePopupEnabled; }

    public String getWelcomePopupHeadline() { return welcomePopupHeadline; }
    public void setWelcomePopupHeadline(String welcomePopupHeadline) { this.welcomePopupHeadline = welcomePopupHeadline; }

    public String getWelcomePopupSubtext() { return welcomePopupSubtext; }
    public void setWelcomePopupSubtext(String welcomePopupSubtext) { this.welcomePopupSubtext = welcomePopupSubtext; }

    public String getWelcomePopupBody() { return welcomePopupBody; }
    public void setWelcomePopupBody(String welcomePopupBody) { this.welcomePopupBody = welcomePopupBody; }

    public String getWelcomePopupButtonLabel() { return welcomePopupButtonLabel; }
    public void setWelcomePopupButtonLabel(String welcomePopupButtonLabel) { this.welcomePopupButtonLabel = welcomePopupButtonLabel; }

    public Integer getNextDaySlotsThreshold() { return nextDaySlotsThreshold; }
    public void setNextDaySlotsThreshold(Integer nextDaySlotsThreshold) { this.nextDaySlotsThreshold = nextDaySlotsThreshold; }

    public Boolean getFirstOrderDiscountEnabled() { return firstOrderDiscountEnabled; }
    public void setFirstOrderDiscountEnabled(Boolean firstOrderDiscountEnabled) { this.firstOrderDiscountEnabled = firstOrderDiscountEnabled; }

    public String getFirstOrderDiscountType() { return firstOrderDiscountType; }
    public void setFirstOrderDiscountType(String firstOrderDiscountType) { this.firstOrderDiscountType = firstOrderDiscountType; }

    public BigDecimal getFirstOrderDiscountValue() { return firstOrderDiscountValue; }
    public void setFirstOrderDiscountValue(BigDecimal firstOrderDiscountValue) { this.firstOrderDiscountValue = firstOrderDiscountValue; }

    public BigDecimal getFirstOrderDiscountMaxAmount() { return firstOrderDiscountMaxAmount; }
    public void setFirstOrderDiscountMaxAmount(BigDecimal firstOrderDiscountMaxAmount) { this.firstOrderDiscountMaxAmount = firstOrderDiscountMaxAmount; }

    public Boolean getNoticePopupEnabled() { return noticePopupEnabled; }
    public void setNoticePopupEnabled(Boolean noticePopupEnabled) { this.noticePopupEnabled = noticePopupEnabled; }

    public String getNoticePopupHeadline() { return noticePopupHeadline; }
    public void setNoticePopupHeadline(String noticePopupHeadline) { this.noticePopupHeadline = noticePopupHeadline; }

    public String getNoticePopupSubtext() { return noticePopupSubtext; }
    public void setNoticePopupSubtext(String noticePopupSubtext) { this.noticePopupSubtext = noticePopupSubtext; }

    public String getNoticePopupBody() { return noticePopupBody; }
    public void setNoticePopupBody(String noticePopupBody) { this.noticePopupBody = noticePopupBody; }

    public String getNoticePopupButtonLabel() { return noticePopupButtonLabel; }
    public void setNoticePopupButtonLabel(String noticePopupButtonLabel) { this.noticePopupButtonLabel = noticePopupButtonLabel; }
}
