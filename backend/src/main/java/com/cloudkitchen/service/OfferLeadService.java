package com.cloudkitchen.service;

import com.cloudkitchen.dto.OfferLeadDto;
import com.cloudkitchen.entity.OfferLead;
import com.cloudkitchen.repository.CustomerRepository;
import com.cloudkitchen.repository.OfferLeadRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class OfferLeadService {

    private final OfferLeadRepository offerLeadRepository;
    private final CustomerRepository customerRepository;

    public OfferLeadService(OfferLeadRepository offerLeadRepository, CustomerRepository customerRepository) {
        this.offerLeadRepository = offerLeadRepository;
        this.customerRepository = customerRepository;
    }

    /**
     * Records a number given at the offer popup, or refreshes one already known.
     *
     * <p>Upsert, never insert: the same person filling a cart on two different days is one
     * lead. Duplicates would not just bloat the list, they would mean a promotion goes out to
     * the same number twice.
     *
     * <p>Returns nothing. The customer gave a number to claim an offer, not to receive a
     * record id, and the popup's behaviour must not depend on what comes back - the discount
     * is applied at checkout whether or not this call ever succeeded.
     */
    @Transactional
    public void capture(String phone, String source) {
        String digits = phone == null ? "" : phone.replaceAll("[^0-9]", "");
        if (digits.length() != 10) return;

        OfferLead lead = offerLeadRepository.findByPhone(digits).orElseGet(() -> {
            OfferLead fresh = new OfferLead();
            fresh.setPhone(digits);
            fresh.setSource(source == null || source.isBlank() ? "cart-offer" : source.trim());
            return fresh;
        });
        // createdAt is left alone on a repeat: when they FIRST gave the number is the fact
        // worth keeping, and it is also the evidence of when consent was given.
        lead.setLastSeenAt(Instant.now());
        offerLeadRepository.save(lead);
    }

    /**
     * Every captured number, newest first, each marked with whether it has since ordered.
     *
     * <p>The ordered flag is looked up per row. At the volume this list reaches - numbers from
     * people who filled a cart - that is a few hundred cheap lookups, and the alternative is a
     * stored flag that silently drifts out of date the moment someone orders.
     */
    @Transactional(readOnly = true)
    public List<OfferLeadDto> getAllForAdmin() {
        return offerLeadRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(lead -> new OfferLeadDto(
                        lead.getId(), lead.getPhone(), lead.getCreatedAt(), lead.getLastSeenAt(),
                        lead.getSource(), customerRepository.findByPhone(lead.getPhone()).isPresent()))
                .toList();
    }

    /** Removes one number - how someone asking not to be contacted is honoured. */
    @Transactional
    public void delete(Long id) {
        offerLeadRepository.deleteById(id);
    }
}
