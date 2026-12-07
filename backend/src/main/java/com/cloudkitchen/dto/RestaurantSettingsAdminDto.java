package com.cloudkitchen.dto;

// Admin view of restaurant settings - identical to the public RestaurantInfoDto plus
// adminEmail, which must never be exposed via the public /api/restaurant-info endpoint.
public record RestaurantSettingsAdminDto(
        String name,
        String phone,
        String nameStyle,
        String tagline,
        String taglineStyle,
        String heroImageUrl,
        String eyebrowText,
        String eyebrowStyle,
        boolean showFeatureBadges,
        String featureBadgesText,
        String adminEmail,
        Boolean expressDeliveryEnabled,
        Integer expressDeliveryMinutes,
        // Banner rotation interval in ms; always populated, never null.
        Integer heroRotationMs,
        // Null or blank means the "Who we are" button is hidden.
        String mailHost,
        Integer mailPort,
        String mailUsername,
        String mailFrom,
        /** Whether a password is stored. The password itself is never returned. */
        boolean mailPasswordSet,
        String aboutUs,
        String orderConfirmMessage,
        boolean welcomePopupEnabled,
        String welcomePopupHeadline,
        String welcomePopupSubtext,
        String welcomePopupBody,
        String welcomePopupButtonLabel,
        boolean noticePopupEnabled,
        String noticePopupHeadline,
        String noticePopupSubtext,
        String noticePopupBody,
        String noticePopupButtonLabel,
        // The welcome offer as actually granted. Public because the checkout page previews the
        // saving before any order exists, and a preview computed from different numbers than
        // the server uses is just a wrong number shown confidently.
        // Show tomorrow's delivery times once today is down to this many windows or fewer.
        // Admin-only: the customer never needs the rule, only its result.
        Integer nextDaySlotsThreshold,
        boolean firstOrderDiscountEnabled,
        String firstOrderDiscountType,
        java.math.BigDecimal firstOrderDiscountValue,
        java.math.BigDecimal firstOrderDiscountMaxAmount
) {}
