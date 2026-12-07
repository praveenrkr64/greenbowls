export interface VariantOption {
  id: number;
  name: string;
  priceDelta: number;
}

export interface VariantGroup {
  id: number;
  name: string;
  required: boolean;
  minSelect: number;
  maxSelect: number;
  options: VariantOption[];
}

export interface MenuItem {
  id: number;
  name: string;
  description: string;
  basePrice: number;
  discountedPrice: number | null;
  category: string;
  imageUrl: string | null;
  variantGroups: VariantGroup[];
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
  /** Display order on the customer menu, lowest first. */
  sortOrder: number;
}

export interface Community {
  id: number;
  name: string;
}

export interface CommunityAdmin {
  id: number;
  name: string;
  active: boolean;
  color: string;
}

export interface DeliveryAgentAdmin {
  id: number;
  name: string;
  phone: string;
  secretKey: string;
  active: boolean;
}

export interface VariantOptionAdmin {
  id: number;
  name: string;
  priceDelta: number;
  active: boolean;
  sortOrder: number;
}

export interface VariantGroupAdmin {
  id: number;
  name: string;
  required: boolean;
  minSelect: number;
  maxSelect: number;
  sortOrder: number;
  options: VariantOptionAdmin[];
}

export interface MenuItemAdmin {
  id: number;
  name: string;
  description: string | null;
  basePrice: number;
  discountedPrice: number | null;
  category: string;
  imageUrl: string | null;
  active: boolean;
  sortOrder: number;
  variantGroups: VariantGroupAdmin[];
}

export interface CartLineSelection {
  groupId: number;
  groupName: string;
  optionId: number;
  optionName: string;
  priceDelta: number;
}

export interface CartLine {
  lineId: string;
  menuItem: MenuItem;
  quantity: number;
  selections: CartLineSelection[];
  unitPrice: number;
}

export interface OrderItemResponse {
  menuItemName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  selections: string[];
}

export interface DeliverySlot {
  id: number;
  label: string;
  // "2026-10-29" - the day this window is being offered for. The server offers one day at a
  // time: today while today can still be cooked for, otherwise tomorrow. Every slot in a
  // response therefore carries the same date.
  deliveryDate: string;
  startTime: string;   // "12:00:00" from java.time.LocalTime
  endTime: string;
  available: boolean;
  soldOut: boolean;
  unavailableReason: string | null;
}

export interface DeliverySlotAdmin {
  id: number;
  label: string;
  startTime: string;
  endTime: string;
  maxOrders: number | null;
  ordersToday: number;
  active: boolean;
  sortOrder: number;
}

export interface Expense {
  id: number;
  itemName: string;
  category: string | null;
  quantity: number | null;
  unit: string | null;
  amount: number;
  spentOn: string;
  vendor: string | null;
  notes: string | null;
}

export interface ExpenseSummary {
  from: string | null;
  to: string | null;
  totalSpend: number;
  byCategory: { category: string; total: number }[];
  topItems: { itemName: string; total: number; purchases: number }[];
  expenses: Expense[];
}

export interface RestaurantInfo {
  name: string;
  phone: string;
  nameStyle: string | null;
  tagline: string | null;
  taglineStyle: string | null;
  heroImageUrl: string | null;
  eyebrowText: string | null;
  eyebrowStyle: string | null;
  showFeatureBadges: boolean;
  featureBadgesText: string | null;
  // Whether checkout should offer the express option, and the promise shown beside it.
  expressDeliveryEnabled: boolean;
  expressDeliveryMinutes: number;
  // How long each banner image is held before the slider advances, in milliseconds.
  heroRotationMs: number;
  // The kitchen's story, shown on /about. Null/blank hides the "Who we are" button.
  aboutUs: string | null;
  // Shown in the confirm-order dialog, above the total.
  orderConfirmMessage: string;
  /** The first-visit welcome popup, all editable from admin. */
  welcomePopupEnabled: boolean;
  welcomePopupHeadline: string;
  welcomePopupSubtext: string;
  welcomePopupBody: string;
  welcomePopupButtonLabel: string;
  /** A standing notice shown on every visit (promo or "closed today"). Off unless enabled. */
  noticePopupEnabled: boolean;
  noticePopupHeadline: string;
  noticePopupSubtext: string;
  noticePopupBody: string;
  noticePopupButtonLabel: string;
  /**
   * The welcome offer actually granted on a first order, as the kitchen has configured it.
   * Public because checkout previews the saving before any order exists - the preview has to
   * be computed from the same numbers the server will use, or it is just a confident wrong
   * figure.
   */
  firstOrderDiscountEnabled: boolean;
  firstOrderDiscountType: FirstOrderDiscountType;
  /** 50 means "50%" when the type is PERCENT, and "₹50" when it is FLAT. */
  firstOrderDiscountValue: number;
  /** The ceiling on a percentage offer. Null means no ceiling, and always null for FLAT. */
  firstOrderDiscountMaxAmount: number | null;
}

/** A percentage of the basket, or a fixed rupee amount. */
export type FirstOrderDiscountType = "PERCENT" | "FLAT";

// Admin view of restaurant settings - identical to RestaurantInfo plus adminEmail,
// which the public /api/restaurant-info never returns.
export interface RestaurantSettingsAdmin extends RestaurantInfo {
  adminEmail: string | null;
  /**
   * Show tomorrow's delivery windows once today is down to this many or fewer. 0 means only
   * once today is completely closed. Admin-only - customers see the result, not the rule.
   */
  nextDaySlotsThreshold: number;
  // SMTP, editable from the admin panel. The password is never returned - only whether one is set.
  mailHost: string | null;
  mailPort: number | null;
  mailUsername: string | null;
  mailFrom: string | null;
  mailPasswordSet: boolean;
}

// One image in the rotating banner at the top of the menu page. Public view - only
// enabled slides are returned. `id` is null for the legacy single hero image, which the
// backend serves as a one-slide list until real slides are configured.
export interface HeroSlide {
  id: number | null;
  imageUrl: string;
}

export interface HeroSlideAdmin {
  id: number;
  enabled: boolean;
  imageUrl: string;
  sortOrder: number;
}

// Public view - only enabled banners are ever returned, so there's no "enabled" field.
export interface PromoBanner {
  id: number;
  message: string;
}

export interface PromoBannerAdmin {
  id: number;
  enabled: boolean;
  message: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  orderCount: number;
  createdAt: string;
}

export interface CustomerProfile {
  name: string;
  phone: string;
  communityId: number;
  communityName: string;
  tower: string;
  flatNumber: string;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface OrderResponse {
  id: number;
  customerName: string;
  customerPhone: string;
  communityName: string;
  communityColor: string;
  tower: string;
  flatNumber: string;
  notes: string | null;
  subtotalAmount: number;
  discountAmount: number;
  discountReason: string | null;
  totalAmount: number;
  status: string;
  createdAt: string;
  deliveryAgentId: number | null;
  deliveryAgentName: string | null;
  deliveryAgentPhone: string | null;
  // null for express orders and for orders placed before slots existed.
  deliverySlotLabel: string | null;
  deliverySlotWindow: string | null;
  // "2026-10-29". Null on express orders and on orders placed before slots could roll over to
  // the next day - those were all same-day.
  deliveryDate: string | null;
  expressDelivery: boolean;
  items: OrderItemResponse[];
}

// A customer asking to be called back about a weekly/monthly plan. Nothing is priced or
// scheduled here - the kitchen agrees bowls, timings and price on the call.
export type SubscriptionPlanType = "WEEKLY" | "MONTHLY";
export type SubscriptionStatus = "NEW" | "CONTACTED" | "CLOSED";

export interface SubscriptionRequest {
  id: number;
  customerName: string;
  phone: string;
  planType: SubscriptionPlanType;
  status: SubscriptionStatus;
  notes: string | null;
  createdAt: string;
}

// --- Coupons -------------------------------------------------------------------------------
export type CouponConditionType = "NONE" | "MIN_ORDER_TOTAL" | "MIN_CATEGORY_QUANTITY";

/** The template the kitchen defines; issuing one mints a Coupon against a phone number. */
export interface CouponType {
  id: number;
  name: string;
  discountAmount: number;
  conditionType: CouponConditionType;
  minOrderTotal: number | null;
  categoryName: string | null;
  minQuantity: number | null;
  validityDays: number;
  autoIssueOnDelivery: boolean;
  /** Master coupon: applies to any number of orders. Implies adminOnly. */
  reusable: boolean;
  /** Only the kitchen can apply it, from the order screen. */
  adminOnly: boolean;
  active: boolean;
  description: string;
}

/** An issued coupon, belonging to one phone number. */
export interface Coupon {
  id: number;
  code: string;
  /** Null for a master coupon, which belongs to nobody. */
  phone: string | null;
  name: string;
  discountAmount: number;
  description: string;
  issuedAt: string;
  expiresAt: string;
  usedAt: string | null;
  usedOrderId: number | null;
  reusable: boolean;
  adminOnly: boolean;
  timesUsed: number;
  expired: boolean;
}

/** Always returned with HTTP 200 - a mistyped code is a normal outcome, not an error. */
export interface CouponValidationResult {
  valid: boolean;
  code: string;
  name: string | null;
  description: string | null;
  discountAmount: number | null;
  reason: string | null;
}

/**
 * Site traffic for a date range.
 *
 * <p>Counts BROWSERS, not people: a visitor is a random id the browser keeps for itself, so
 * nobody is identified and clearing site data makes a visitor look new. ordersPlaced comes from
 * the orders table, not from tracking, and is there for context next to the rest.
 */
export interface AnalyticsSummary {
  from: string;
  to: string;
  uniqueVisitors: number;
  pageViews: number;
  addToCartEvents: number;
  visitorsWhoAddedToCart: number;
  ordersPlaced: number;
  topAddedItems: { name: string; count: number }[];
  visitorsPerDay: { day: string; uniqueVisitors: number }[];
}
