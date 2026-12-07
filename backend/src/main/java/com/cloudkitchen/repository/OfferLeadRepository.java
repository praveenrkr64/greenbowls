package com.cloudkitchen.repository;

import com.cloudkitchen.entity.OfferLead;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface OfferLeadRepository extends JpaRepository<OfferLead, Long> {
    Optional<OfferLead> findByPhone(String phone);
    List<OfferLead> findAllByOrderByCreatedAtDesc();
}
