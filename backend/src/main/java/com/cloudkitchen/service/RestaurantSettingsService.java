package com.cloudkitchen.service;

import com.cloudkitchen.dto.RestaurantInfoDto;
import com.cloudkitchen.dto.RestaurantSettingsAdminDto;
import com.cloudkitchen.dto.RestaurantSettingsAdminRequest;
import com.cloudkitchen.entity.RestaurantSettings;
import com.cloudkitchen.repository.RestaurantSettingsRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;

@Service
public class RestaurantSettingsService {

    /** Used until an admin writes their own. */
    private static final String DEFAULT_CONFIRM_MESSAGE =
            "We will call you shortly to confirm this order before we start cooking.";

    /** The "20 minute delivery" of the feature name, used until an admin sets otherwise. */
    private static final int DEFAULT_EXPRESS_MINUTES = 20;

    /**
     * Show tomorrow's delivery windows once today is down to this many or fewer. Matches the
     * value that was hard-coded before this became editable.
     */
    private static final int DEFAULT_NEXT_DAY_SLOTS_THRESHOLD = 2;

    /** Banner rotation interval, used until an admin sets one. Matches the old hard-coded value. */
    private static final int DEFAULT_HERO_ROTATION_MS = 5000;

    // The welcome popup's wording, used until the kitchen edits it. DERIVED from the discount
    // the server actually grants, so an admin who switches to a flat Rs 50 does not leave a
    // popup shouting "50% OFF" over an offer that no longer exists. Anything the kitchen types
    // itself still wins - this is only the fallback.
    private static final String DEFAULT_POPUP_SUBTEXT = "on your first order";
    private static final String DEFAULT_POPUP_BUTTON = "View menu";

    // Used when the welcome offer is switched off entirely. A popup is still allowed - the
    // kitchen may want to greet first-time visitors - but it must not invent a discount.
    private static final String NO_OFFER_POPUP_HEADLINE = "Welcome";
    private static final String NO_OFFER_POPUP_SUBTEXT = "good to see you here";
    private static final String NO_OFFER_POPUP_BODY = "";

    private static String defaultPopupHeadline(FirstOrderDiscount d) {
        if (!d.enabled()) return NO_OFFER_POPUP_HEADLINE;
        return d.isFlat()
                ? "₹" + FirstOrderDiscount.plain(d.value()) + " OFF"
                : FirstOrderDiscount.plain(d.value()) + "% OFF";
    }

    private static String defaultPopupSubtext(FirstOrderDiscount d) {
        return d.enabled() ? DEFAULT_POPUP_SUBTEXT : NO_OFFER_POPUP_SUBTEXT;
    }

    private static String defaultPopupBody(FirstOrderDiscount d) {
        if (!d.enabled()) return NO_OFFER_POPUP_BODY;
        // The cap is worth stating only when it can actually bite. A flat amount has none, and
        // mentioning a "maximum" that equals the discount would just read as fine print.
        if (!d.isFlat() && d.maxAmount() != null && d.maxAmount().signum() > 0) {
            return "Maximum ₹" + FirstOrderDiscount.plain(d.maxAmount())
                    + " off \u2014 applied automatically at checkout.";
        }
        return "Applied automatically at checkout.";
    }

    // The always-shown notice. OFF by default and intentionally blank-ish: a standing message
    // on every visit is intrusive, so it only appears once the kitchen writes one and turns it
    // on. These defaults exist so the fields are never null to a client, not as copy to ship.
    private static final String DEFAULT_NOTICE_HEADLINE = "A quick note";
    private static final String DEFAULT_NOTICE_SUBTEXT = "";
    private static final String DEFAULT_NOTICE_BODY = "";
    private static final String DEFAULT_NOTICE_BUTTON = "Got it";

    /** Shorthand for the two "no settings row has ever been saved" fallbacks below. */
    private static final FirstOrderDiscount LEGACY = FirstOrderDiscount.legacyDefault();

    private final RestaurantSettingsRepository restaurantSettingsRepository;

    // Fallback defaults until an admin saves real settings for the first time.
    @Value("${app.restaurant.name:MR Green Bowls}")
    private String defaultName;

    @Value("${app.restaurant.phone:+91 98765 43210}")
    private String defaultPhone;

    @Value("${app.restaurant.tagline:Build your bowl. Pick your sprouts, your protein, your rice - delivered fresh to your door.}")
    private String defaultTagline;

    @Value("${app.restaurant.eyebrow-text:Fresh - High-protein - Made to order}")
    private String defaultEyebrowText;

    @Value("${app.restaurant.feature-badges:High Protein, 100% Natural, No Preservatives}")
    private String defaultFeatureBadgesText;

    @Value("${app.admin.notification-email:}")
    private String defaultAdminEmail;

    public RestaurantSettingsService(RestaurantSettingsRepository restaurantSettingsRepository) {
        this.restaurantSettingsRepository = restaurantSettingsRepository;
    }

    // Public: never includes adminEmail - see RestaurantSettingsAdminDto for the
    // admin-only view that does.
    @Transactional(readOnly = true)
    public RestaurantInfoDto getSettings() {
        return restaurantSettingsRepository.findById(RestaurantSettings.SINGLETON_ID)
                .map(this::toDto)
                .orElse(new RestaurantInfoDto(defaultName, defaultPhone, null, defaultTagline, null, null,
                        defaultEyebrowText, null, false, defaultFeatureBadgesText,
                        false, DEFAULT_EXPRESS_MINUTES, DEFAULT_HERO_ROTATION_MS, null, DEFAULT_CONFIRM_MESSAGE,
                        true, defaultPopupHeadline(FirstOrderDiscount.legacyDefault()),
                        defaultPopupSubtext(FirstOrderDiscount.legacyDefault()),
                        defaultPopupBody(FirstOrderDiscount.legacyDefault()), DEFAULT_POPUP_BUTTON,
                        false, DEFAULT_NOTICE_HEADLINE, DEFAULT_NOTICE_SUBTEXT, DEFAULT_NOTICE_BODY, DEFAULT_NOTICE_BUTTON,
                        LEGACY.enabled(), LEGACY.type(), LEGACY.value(), LEGACY.maxAmount()));
    }

    @Transactional(readOnly = true)
    public RestaurantSettingsAdminDto getSettingsForAdmin() {
        return restaurantSettingsRepository.findById(RestaurantSettings.SINGLETON_ID)
                .map(this::toAdminDto)
                .orElse(new RestaurantSettingsAdminDto(
                        defaultName, defaultPhone, null, defaultTagline, null, null, defaultEyebrowText, null,
                        false, defaultFeatureBadgesText, defaultAdminEmail,
                        false, DEFAULT_EXPRESS_MINUTES, DEFAULT_HERO_ROTATION_MS,
                        null, null, null, null, false, null, DEFAULT_CONFIRM_MESSAGE,
                        true, defaultPopupHeadline(LEGACY), defaultPopupSubtext(LEGACY),
                        defaultPopupBody(LEGACY), DEFAULT_POPUP_BUTTON,
                        false, DEFAULT_NOTICE_HEADLINE, DEFAULT_NOTICE_SUBTEXT, DEFAULT_NOTICE_BODY, DEFAULT_NOTICE_BUTTON,
                        DEFAULT_NEXT_DAY_SLOTS_THRESHOLD,
                        LEGACY.enabled(), LEGACY.type(), LEGACY.value(), LEGACY.maxAmount()
                ));
    }

    // Used by EmailNotificationService - a single string, not the full settings object,
    // since that's all a notification send needs.
    @Transactional(readOnly = true)
    public String getAdminNotificationEmail() {
        return restaurantSettingsRepository.findById(RestaurantSettings.SINGLETON_ID)
                .map(RestaurantSettings::getAdminEmail)
                .filter(email -> email != null && !email.isBlank())
                .orElse(defaultAdminEmail);
    }

    /**
     * Whether express ("20 minute") delivery is currently offered.
     *
     * <p>Read at order time rather than trusted from the request: a browser tab opened before
     * the kitchen switched express off would otherwise still be able to place one.
     */
    /** The kitchen's display name, used in push and email copy. */
    @Transactional(readOnly = true)
    public String getRestaurantName() {
        return restaurantSettingsRepository.findById(RestaurantSettings.SINGLETON_ID)
                .map(RestaurantSettings::getName)
                .filter(n -> n != null && !n.isBlank())
                .orElse(defaultName);
    }

    /**
     * The legacy single banner image. Used only as HeroSlideService's fallback when no
     * hero slides are configured, so the image live in production today keeps showing.
     */
    @Transactional(readOnly = true)
    public String getHeroImageUrl() {
        return restaurantSettingsRepository.findById(RestaurantSettings.SINGLETON_ID)
                .map(RestaurantSettings::getHeroImageUrl)
                .filter(url -> url != null && !url.isBlank())
                .orElse(null);
    }

    /** The SMTP settings an admin saved, or null when none are stored. */
    public record MailSettings(String host, Integer port, String username, String password, String from) {
        public boolean isConfigured() {
            return host != null && !host.isBlank();
        }
    }

    @Transactional(readOnly = true)
    public MailSettings getMailSettings() {
        return restaurantSettingsRepository.findById(RestaurantSettings.SINGLETON_ID)
                .map(s -> new MailSettings(s.getMailHost(), s.getMailPort(), s.getMailUsername(),
                        s.getMailPassword(), s.getMailFrom()))
                .orElse(new MailSettings(null, null, null, null, null));
    }

    /**
     * The welcome offer as the kitchen has it configured right now.
     *
     * <p>Read at order time rather than trusted from the checkout page, for the same reason
     * express delivery is: a tab opened before the offer changed must not be able to claim the
     * old one.
     */
    /**
     * How few orderable windows today must be down to before tomorrow's are offered too.
     *
     * <p>Zero is meaningful and allowed: it means "only once today is completely closed",
     * which is how the site behaved before the threshold existed. Negative is not, and is
     * treated as unset.
     */
    @Transactional(readOnly = true)
    public int getNextDaySlotsThreshold() {
        return restaurantSettingsRepository.findById(RestaurantSettings.SINGLETON_ID)
                .map(RestaurantSettings::getNextDaySlotsThreshold)
                .filter(n -> n != null && n >= 0)
                .orElse(DEFAULT_NEXT_DAY_SLOTS_THRESHOLD);
    }

    @Transactional(readOnly = true)
    public FirstOrderDiscount getFirstOrderDiscount() {
        return restaurantSettingsRepository.findById(RestaurantSettings.SINGLETON_ID)
                .map(RestaurantSettingsService::readDiscount)
                .orElseGet(FirstOrderDiscount::legacyDefault);
    }

    /**
     * Reads the four columns into the rule, filling each null with what was hard-coded before
     * the columns existed. A row written before this feature has all four null and so still
     * means "50% off, capped at Rs 100" - nothing changes until an admin says so.
     */
    private static FirstOrderDiscount readDiscount(RestaurantSettings s) {
        FirstOrderDiscount legacy = FirstOrderDiscount.legacyDefault();
        // The type column is the marker for "an admin has saved this offer at least once".
        // It matters for the ceiling: a null cap on an untouched row means the Rs 100 that was
        // hard-coded, while a null cap on a row the admin has saved means they cleared it and
        // want no ceiling. Without something to tell those apart, "no limit" would be
        // unsayable - it would silently come back as Rs 100.
        boolean configured = s.getFirstOrderDiscountType() != null
                && !s.getFirstOrderDiscountType().isBlank();
        BigDecimal value = s.getFirstOrderDiscountValue();
        BigDecimal cap = s.getFirstOrderDiscountMaxAmount() != null
                ? s.getFirstOrderDiscountMaxAmount()
                : (configured ? null : legacy.maxAmount());
        return new FirstOrderDiscount(
                !Boolean.FALSE.equals(s.getFirstOrderDiscountEnabled()),
                configured ? s.getFirstOrderDiscountType().trim().toUpperCase() : legacy.type(),
                value != null && value.signum() > 0 ? value : legacy.value(),
                cap);
    }

    @Transactional(readOnly = true)
    public boolean isExpressDeliveryEnabled() {
        return restaurantSettingsRepository.findById(RestaurantSettings.SINGLETON_ID)
                .map(s -> Boolean.TRUE.equals(s.getExpressDeliveryEnabled()))
                .orElse(false);   // no settings row yet means the kitchen never switched it on
    }

    /** Minutes promised for express delivery; 20 unless the admin has changed it. */
    @Transactional(readOnly = true)
    public int getExpressDeliveryMinutes() {
        return restaurantSettingsRepository.findById(RestaurantSettings.SINGLETON_ID)
                .map(RestaurantSettings::getExpressDeliveryMinutes)
                .filter(m -> m != null && m > 0)
                .orElse(DEFAULT_EXPRESS_MINUTES);
    }

    @Transactional
    public RestaurantSettingsAdminDto updateSettings(RestaurantSettingsAdminRequest request) {
        RestaurantSettings settings = restaurantSettingsRepository.findById(RestaurantSettings.SINGLETON_ID)
                .orElseGet(RestaurantSettings::new);
        settings.setName(request.getName());
        settings.setPhone(request.getPhone());
        settings.setNameStyle(blankToNull(request.getNameStyle()));
        settings.setTagline(blankToNull(request.getTagline()));
        settings.setTaglineStyle(blankToNull(request.getTaglineStyle()));
        settings.setHeroImageUrl(blankToNull(request.getHeroImageUrl()));
        settings.setEyebrowText(blankToNull(request.getEyebrowText()));
        settings.setEyebrowStyle(blankToNull(request.getEyebrowStyle()));
        settings.setShowFeatureBadges(request.isShowFeatureBadges());
        settings.setFeatureBadgesText(blankToNull(request.getFeatureBadgesText()));
        settings.setAdminEmail(blankToNull(request.getAdminEmail()));
        // Only overwritten when the admin actually sent a value -- a partial update from an
        // older client must not silently switch express delivery off.
        if (request.getExpressDeliveryEnabled() != null) {
            settings.setExpressDeliveryEnabled(request.getExpressDeliveryEnabled());
        }
        // Null means "not sent" (the banner card posts settings without this field); an empty
        // string means "clear it", which blankToNull turns back into null.
        if (request.getAboutUs() != null) {
            settings.setAboutUs(blankToNull(request.getAboutUs()));
        }
        // Null means "not sent"; empty string clears. The PASSWORD is special: blank means
        // "leave the stored one alone", because the admin form never receives it back to resend.
        if (request.getMailHost() != null) settings.setMailHost(blankToNull(request.getMailHost()));
        if (request.getMailPort() != null) settings.setMailPort(request.getMailPort());
        if (request.getMailUsername() != null) settings.setMailUsername(blankToNull(request.getMailUsername()));
        if (request.getMailFrom() != null) settings.setMailFrom(blankToNull(request.getMailFrom()));
        if (request.getMailPassword() != null && !request.getMailPassword().isBlank()) {
            settings.setMailPassword(request.getMailPassword().trim());
        }
        if (request.getClearMailPassword() != null && request.getClearMailPassword()) {
            settings.setMailPassword(null);
        }
        if (request.getOrderConfirmMessage() != null) {
            settings.setOrderConfirmMessage(blankToNull(request.getOrderConfirmMessage()));
        }
        if (request.getWelcomePopupEnabled() != null) {
            settings.setWelcomePopupEnabled(request.getWelcomePopupEnabled());
        }
        // Blank clears the field, which makes it fall back to the default wording rather than
        // showing an empty card.
        if (request.getWelcomePopupHeadline() != null) {
            settings.setWelcomePopupHeadline(blankToNull(request.getWelcomePopupHeadline()));
        }
        if (request.getWelcomePopupSubtext() != null) {
            settings.setWelcomePopupSubtext(blankToNull(request.getWelcomePopupSubtext()));
        }
        if (request.getWelcomePopupBody() != null) {
            settings.setWelcomePopupBody(blankToNull(request.getWelcomePopupBody()));
        }
        if (request.getWelcomePopupButtonLabel() != null) {
            settings.setWelcomePopupButtonLabel(blankToNull(request.getWelcomePopupButtonLabel()));
        }
        // Null is "not sent" as everywhere else on this request. Negative is rejected rather
        // than stored, since it would silently behave as zero.
        if (request.getNextDaySlotsThreshold() != null) {
            if (request.getNextDaySlotsThreshold() < 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Next-day slot threshold cannot be negative.");
            }
            settings.setNextDaySlotsThreshold(request.getNextDaySlotsThreshold());
        }
        if (request.getFirstOrderDiscountEnabled() != null) {
            settings.setFirstOrderDiscountEnabled(request.getFirstOrderDiscountEnabled());
        }
        if (request.getFirstOrderDiscountType() != null) {
            // Anything that is not FLAT is stored as PERCENT rather than rejected: a typo from
            // a hand-rolled request should land on the safer of the two, not on a free meal.
            settings.setFirstOrderDiscountType(
                    FirstOrderDiscount.FLAT.equalsIgnoreCase(request.getFirstOrderDiscountType().trim())
                            ? FirstOrderDiscount.FLAT : FirstOrderDiscount.PERCENT);
        }
        if (request.getFirstOrderDiscountValue() != null) {
            settings.setFirstOrderDiscountValue(request.getFirstOrderDiscountValue());
        }
        // Null is "not sent" everywhere else on this request, so clearing the cap needs its own
        // signal: a zero or negative value means "no ceiling" and is stored as null.
        if (request.getFirstOrderDiscountMaxAmount() != null) {
            settings.setFirstOrderDiscountMaxAmount(
                    request.getFirstOrderDiscountMaxAmount().signum() > 0
                            ? request.getFirstOrderDiscountMaxAmount() : null);
        }
        if (request.getNoticePopupEnabled() != null) {
            settings.setNoticePopupEnabled(request.getNoticePopupEnabled());
        }
        if (request.getNoticePopupHeadline() != null) {
            settings.setNoticePopupHeadline(blankToNull(request.getNoticePopupHeadline()));
        }
        if (request.getNoticePopupSubtext() != null) {
            settings.setNoticePopupSubtext(blankToNull(request.getNoticePopupSubtext()));
        }
        if (request.getNoticePopupBody() != null) {
            settings.setNoticePopupBody(blankToNull(request.getNoticePopupBody()));
        }
        if (request.getNoticePopupButtonLabel() != null) {
            settings.setNoticePopupButtonLabel(blankToNull(request.getNoticePopupButtonLabel()));
        }
        if (request.getExpressDeliveryMinutes() != null) {
            settings.setExpressDeliveryMinutes(request.getExpressDeliveryMinutes());
        }
        // Null means "not sent", not "reset". The Restaurant details form posts the whole settings
        // object without this field, so without the guard saving a phone number would silently
        // reset the banner speed.
        if (request.getHeroRotationMs() != null) {
            settings.setHeroRotationMs(request.getHeroRotationMs());
        }
        RestaurantSettings saved = restaurantSettingsRepository.save(settings);
        return toAdminDto(saved);
    }

    private RestaurantInfoDto toDto(RestaurantSettings s) {
        FirstOrderDiscount discount = readDiscount(s);
        return new RestaurantInfoDto(
                s.getName(), s.getPhone(), s.getNameStyle(),
                s.getTagline() != null ? s.getTagline() : defaultTagline, s.getTaglineStyle(),
                s.getHeroImageUrl(),
                s.getEyebrowText() != null ? s.getEyebrowText() : defaultEyebrowText, s.getEyebrowStyle(),
                Boolean.TRUE.equals(s.getShowFeatureBadges()),
                s.getFeatureBadgesText() != null ? s.getFeatureBadgesText() : defaultFeatureBadgesText,
                Boolean.TRUE.equals(s.getExpressDeliveryEnabled()),
                s.getExpressDeliveryMinutes() != null && s.getExpressDeliveryMinutes() > 0
                        ? s.getExpressDeliveryMinutes() : DEFAULT_EXPRESS_MINUTES,
                s.getHeroRotationMs() != null && s.getHeroRotationMs() > 0
                        ? s.getHeroRotationMs() : DEFAULT_HERO_ROTATION_MS,
                s.getAboutUs(),
                s.getOrderConfirmMessage() != null && !s.getOrderConfirmMessage().isBlank()
                        ? s.getOrderConfirmMessage() : DEFAULT_CONFIRM_MESSAGE,
                // Null means ON: a kitchen that has never opened this screen still gets the popup.
                !Boolean.FALSE.equals(s.getWelcomePopupEnabled()),
                orDefault(s.getWelcomePopupHeadline(), defaultPopupHeadline(discount)),
                orDefault(s.getWelcomePopupSubtext(), defaultPopupSubtext(discount)),
                orDefault(s.getWelcomePopupBody(), defaultPopupBody(discount)),
                orDefault(s.getWelcomePopupButtonLabel(), DEFAULT_POPUP_BUTTON),
                // Null means OFF here, the opposite of the welcome popup: a message shown on
                // every single visit must be something the kitchen switched on deliberately.
                Boolean.TRUE.equals(s.getNoticePopupEnabled()),
                orDefault(s.getNoticePopupHeadline(), DEFAULT_NOTICE_HEADLINE),
                orDefault(s.getNoticePopupSubtext(), DEFAULT_NOTICE_SUBTEXT),
                orDefault(s.getNoticePopupBody(), DEFAULT_NOTICE_BODY),
                orDefault(s.getNoticePopupButtonLabel(), DEFAULT_NOTICE_BUTTON),
                discount.enabled(), discount.type(), discount.value(), discount.maxAmount()
        );
    }

    private RestaurantSettingsAdminDto toAdminDto(RestaurantSettings s) {
        FirstOrderDiscount discount = readDiscount(s);
        return new RestaurantSettingsAdminDto(
                s.getName(), s.getPhone(), s.getNameStyle(),
                s.getTagline() != null ? s.getTagline() : defaultTagline, s.getTaglineStyle(),
                s.getHeroImageUrl(),
                s.getEyebrowText() != null ? s.getEyebrowText() : defaultEyebrowText, s.getEyebrowStyle(),
                Boolean.TRUE.equals(s.getShowFeatureBadges()),
                s.getFeatureBadgesText() != null ? s.getFeatureBadgesText() : defaultFeatureBadgesText,
                s.getAdminEmail() != null ? s.getAdminEmail() : defaultAdminEmail,
                Boolean.TRUE.equals(s.getExpressDeliveryEnabled()),
                s.getExpressDeliveryMinutes() != null && s.getExpressDeliveryMinutes() > 0
                        ? s.getExpressDeliveryMinutes() : DEFAULT_EXPRESS_MINUTES,
                s.getHeroRotationMs() != null && s.getHeroRotationMs() > 0
                        ? s.getHeroRotationMs() : DEFAULT_HERO_ROTATION_MS,
                                s.getMailHost(), s.getMailPort(), s.getMailUsername(), s.getMailFrom(),
                // Only whether one exists - the password itself never leaves the server.
                s.getMailPassword() != null && !s.getMailPassword().isBlank(),
                s.getAboutUs(),
                s.getOrderConfirmMessage() != null && !s.getOrderConfirmMessage().isBlank()
                        ? s.getOrderConfirmMessage() : DEFAULT_CONFIRM_MESSAGE,
                // Null means ON: a kitchen that has never opened this screen still gets the popup.
                !Boolean.FALSE.equals(s.getWelcomePopupEnabled()),
                orDefault(s.getWelcomePopupHeadline(), defaultPopupHeadline(discount)),
                orDefault(s.getWelcomePopupSubtext(), defaultPopupSubtext(discount)),
                orDefault(s.getWelcomePopupBody(), defaultPopupBody(discount)),
                orDefault(s.getWelcomePopupButtonLabel(), DEFAULT_POPUP_BUTTON),
                // Null means OFF here, the opposite of the welcome popup: a message shown on
                // every single visit must be something the kitchen switched on deliberately.
                Boolean.TRUE.equals(s.getNoticePopupEnabled()),
                orDefault(s.getNoticePopupHeadline(), DEFAULT_NOTICE_HEADLINE),
                orDefault(s.getNoticePopupSubtext(), DEFAULT_NOTICE_SUBTEXT),
                orDefault(s.getNoticePopupBody(), DEFAULT_NOTICE_BODY),
                orDefault(s.getNoticePopupButtonLabel(), DEFAULT_NOTICE_BUTTON),
                s.getNextDaySlotsThreshold() != null && s.getNextDaySlotsThreshold() >= 0
                        ? s.getNextDaySlotsThreshold() : DEFAULT_NEXT_DAY_SLOTS_THRESHOLD,
                discount.enabled(), discount.type(), discount.value(), discount.maxAmount()
        );
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    /** Stored value when the kitchen has set one, otherwise the built-in wording. */
    private static String orDefault(String value, String fallback) {
        return value != null && !value.isBlank() ? value : fallback;
    }
}
