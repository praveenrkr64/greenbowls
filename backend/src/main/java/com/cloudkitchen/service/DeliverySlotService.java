package com.cloudkitchen.service;

import com.cloudkitchen.dto.DeliverySlotAdminDto;
import com.cloudkitchen.dto.DeliverySlotAdminRequest;
import com.cloudkitchen.dto.DeliverySlotDto;
import com.cloudkitchen.entity.DeliverySlot;
import com.cloudkitchen.entity.OrderStatus;
import com.cloudkitchen.repository.DeliverySlotRepository;
import com.cloudkitchen.repository.OrderRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;

@Service
public class DeliverySlotService {

    // The kitchen's own timezone. "Is this slot in the past?" and "how many orders does it
    // have today?" are both questions about the kitchen's local day, not the server's UTC
    // day or the customer's device clock -- an order at 23:30 IST must not count against
    // tomorrow's capacity because UTC has already rolled over.
    private static final ZoneId KITCHEN_ZONE = ZoneId.of("Asia/Kolkata");

    // The kitchen needs this long to cook and get out of the door, so a slot is only offered
    // while its START is still at least this far away. Ordering at 07:15 cannot take the 07:30
    // window; the next one it can take is 08:00.
    private static final int PREP_LEAD_MINUTES = 30;

    private final DeliverySlotRepository slotRepository;
    private final OrderRepository orderRepository;
    private final RestaurantSettingsService restaurantSettingsService;

    public DeliverySlotService(DeliverySlotRepository slotRepository, OrderRepository orderRepository,
                               RestaurantSettingsService restaurantSettingsService) {
        this.slotRepository = slotRepository;
        this.orderRepository = orderRepository;
        this.restaurantSettingsService = restaurantSettingsService;
    }

    /**
     * What the customer can pick, each entry carrying the day it is for.
     *
     * <p>Today's remaining windows, and tomorrow's as well once today is down to two or fewer.
     * A couple of late windows is barely a choice - the customer who can make neither would
     * simply leave. Showing tomorrow beside them turns a lost order into one placed a day
     * ahead.
     *
     * <p>Once today has nothing left at all this naturally becomes tomorrow's list on its own,
     * which is the late-evening case: at 22:00 there is no "today" left to show.
     *
     * <p>Every entry carries its {@code deliveryDate}, because the windows repeat daily and
     * "07:00 - 07:30" alone cannot say which morning it means. When both days are on offer the
     * SAME slot id appears twice, once per day - so an id no longer identifies a choice, and
     * callers must carry the date with it.
     */
    @Transactional(readOnly = true)
    public List<DeliverySlotDto> getSelectableSlots() {
        return offeredSlots().stream().map(this::toCustomerDto).toList();
    }

    /** A slot offered for a particular day. */
    public record SlotOnDay(DeliverySlot slot, LocalDate date) {}

    /**
     * The one place that decides what is on offer, used both to build the checkout list and to
     * validate the submitted choice. Two separate rules would drift, and the way they drift is
     * a customer being shown a window the submit path then rejects.
     *
     * <p>Sold-out windows stay in the list for whichever day is shown - a customer whose usual
     * slot has filled needs to see that it filled, not a silently shorter list. They just do
     * not count towards "is there a real choice here", which is about what can be ordered.
     */
    private List<SlotOnDay> offeredSlots() {
        ZonedDateTime readyAt = ZonedDateTime.now(KITCHEN_ZONE).plusMinutes(PREP_LEAD_MINUTES);
        List<DeliverySlot> active = slotRepository.findByActiveTrueOrderBySortOrderAscStartTimeAsc();
        LocalDate today = LocalDate.now(KITCHEN_ZONE);

        List<DeliverySlot> todays = active.stream()
                .filter(slot -> startsOnOrAfter(slot, today, readyAt))
                .toList();
        long openToday = todays.stream().filter(slot -> !isFull(slot, today)).count();

        List<SlotOnDay> offered = new java.util.ArrayList<>(
                todays.stream().map(slot -> new SlotOnDay(slot, today)).toList());

        // Read per request, not cached: the kitchen can change this mid-evening, and the next
        // customer to load checkout should get the new rule rather than the one in force when
        // the server started.
        if (openToday <= restaurantSettingsService.getNextDaySlotsThreshold()) {
            LocalDate tomorrow = today.plusDays(1);
            active.stream()
                    .filter(slot -> startsOnOrAfter(slot, tomorrow, readyAt))
                    .forEach(slot -> offered.add(new SlotOnDay(slot, tomorrow)));
        }
        return offered;
    }

    /**
     * Whether this slot's start on the given day is still far enough away to cook for.
     *
     * <p>Compared as full zoned timestamps rather than LocalTime. At 23:50 the cutoff is 00:20
     * the NEXT day; as bare times 00:20 sorts before every slot in the list and would quietly
     * re-open the whole day, so the date has to be part of the comparison.
     */
    private boolean startsOnOrAfter(DeliverySlot slot, LocalDate date, ZonedDateTime readyAt) {
        ZonedDateTime slotStart = slot.getStartTime().atDate(date).atZone(KITCHEN_ZONE);
        return !slotStart.isBefore(readyAt);
    }

    private DeliverySlotDto toCustomerDto(SlotOnDay offered) {
        boolean soldOut = isFull(offered.slot(), offered.date());
        return new DeliverySlotDto(offered.slot().getId(), offered.slot().getLabel(), offered.date(),
                offered.slot().getStartTime(), offered.slot().getEndTime(),
                !soldOut, soldOut, soldOut ? "Fully booked" : null);
    }

    @Transactional(readOnly = true)
    public List<DeliverySlotAdminDto> getAllForAdmin() {
        return slotRepository.findAllByOrderBySortOrderAscStartTimeAsc().stream()
                .map(slot -> new DeliverySlotAdminDto(slot.getId(), slot.getLabel(),
                        slot.getStartTime(), slot.getEndTime(), slot.getMaxOrders(),
                        ordersOn(slot.getId(), LocalDate.now(KITCHEN_ZONE)), slot.isActive(), slot.getSortOrder()))
                .toList();
    }

    /** A slot together with the day it was accepted for. */
    public record SelectedSlot(DeliverySlot slot, LocalDate deliveryDate) {}

    /**
     * Checks a slot is a legitimate choice, and returns it with the day it is for. Called when
     * an order is placed, NOT when the checkout page is rendered -- a slot can fill in between
     * the two, and validating only at render time would let the last two customers both take
     * the last place.
     *
     * <p>Validated against the same list the checkout page was built from, so anything the
     * page could not have shown is refused whatever else is true of it.
     *
     * @param intendedDate the day the customer's page was offering it for. Required in
     *                     practice now that both days can be on offer at once: the same slot
     *                     id then means two different deliveries, and only the date separates
     *                     them. Null comes from a client too old to send one, and is read as
     *                     the EARLIEST day that slot is offered for - the sooner delivery,
     *                     which is the one such a client was showing.
     */
    @Transactional(readOnly = true)
    public SelectedSlot requireSelectable(Long slotId, LocalDate intendedDate) {
        List<SlotOnDay> offered = offeredSlots();

        SlotOnDay match = offered.stream()
                .filter(o -> o.slot().getId().equals(slotId))
                .filter(o -> intendedDate == null || intendedDate.equals(o.date()))
                .findFirst()
                .orElse(null);

        if (match == null) {
            // Distinguish the two reasons, because they ask the customer to do different
            // things: a slot that still exists but is no longer offered means "pick again",
            // while one that has been deleted outright means the page itself is stale.
            if (!slotRepository.existsById(slotId)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "That delivery slot no longer exists");
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    intendedDate != null
                            ? "Delivery times have moved on since this page loaded. Please pick again."
                            : "That delivery time has passed. Please pick another.");
        }
        if (isFull(match.slot(), match.date())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "That delivery slot has just filled up. Please pick another.");
        }
        return new SelectedSlot(match.slot(), match.date());
    }

    private boolean isFull(DeliverySlot slot, LocalDate date) {
        return !slot.isUnlimited() && ordersOn(slot.getId(), date) >= slot.getMaxOrders();
    }

    /**
     * Orders this slot holds for the given delivery day, cancellations excluded.
     *
     * <p>Counted on the DELIVERY day, not the day the order was placed. The two parted company
     * the moment a 22:00 customer could book tomorrow's 07:00 window: charging that order to
     * tonight would leave tomorrow's 07:00 free to fill a second time over.
     */
    private long ordersOn(Long slotId, LocalDate date) {
        // Cancelled orders free their place back up -- otherwise a slot stays "full" all day
        // because of an order nobody is cooking.
        return orderRepository.countByDeliverySlotIdAndDeliveryDateAndStatusNot(
                slotId, date, OrderStatus.CANCELLED);
    }

    @Transactional
    public DeliverySlotAdminDto create(DeliverySlotAdminRequest request) {
        DeliverySlot slot = new DeliverySlot();
        apply(slot, request);
        return toAdminDto(slotRepository.save(slot));
    }

    @Transactional
    public DeliverySlotAdminDto update(Long id, DeliverySlotAdminRequest request) {
        DeliverySlot slot = slotRepository.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Delivery slot not found"));
        apply(slot, request);
        return toAdminDto(slotRepository.save(slot));
    }

    @Transactional
    public void delete(Long id) {
        if (!slotRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Delivery slot not found");
        }
        // The orders.delivery_slot_id foreign key has no ON DELETE action, so a slot any order
        // has ever used CANNOT be deleted - the database refuses it. Said plainly here, because
        // letting it through produced a 500 and a stack trace where the admin wanted an answer.
        // Deactivating is the real operation: the slot stops being offered and its past orders
        // keep their delivery time.
        if (orderRepository.existsByDeliverySlotId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This delivery time has orders against it, so it can't be deleted. "
                            + "Switch it off instead and it will stop being offered.");
        }
        slotRepository.deleteById(id);
    }

    private void apply(DeliverySlot slot, DeliverySlotAdminRequest request) {
        if (!request.getEndTime().isAfter(request.getStartTime())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "End time must be after start time");
        }
        // The admin sets times only; the customer identifies a slot by its window. The column is
        // NOT NULL on a populated table, so rather than migrate its nullability we keep filling it
        // with the window itself. Any label an older client still sends is honoured.
        String label = request.getLabel() == null ? "" : request.getLabel().trim();
        slot.setLabel(label.isEmpty()
                ? request.getStartTime() + " - " + request.getEndTime()
                : label);
        slot.setStartTime(request.getStartTime());
        slot.setEndTime(request.getEndTime());
        slot.setMaxOrders(request.getMaxOrders());
        if (request.getActive() != null) {
            slot.setActive(request.getActive());
        }
        if (request.getSortOrder() != null) {
            slot.setSortOrder(request.getSortOrder());
        }
    }

    private DeliverySlotAdminDto toAdminDto(DeliverySlot slot) {
        return new DeliverySlotAdminDto(slot.getId(), slot.getLabel(), slot.getStartTime(),
                slot.getEndTime(), slot.getMaxOrders(), ordersOn(slot.getId(), LocalDate.now(KITCHEN_ZONE)),
                slot.isActive(), slot.getSortOrder());
    }
}
