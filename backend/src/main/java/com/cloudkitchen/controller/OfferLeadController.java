package com.cloudkitchen.controller;

import com.cloudkitchen.dto.OfferLeadCreate;
import com.cloudkitchen.dto.OfferLeadDto;
import com.cloudkitchen.service.OfferLeadService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/**
 * Leaving a number is PUBLIC - it is a customer claiming an offer. Reading the list is
 * admin-only: it is a list of people's phone numbers, and the one thing worse than not having
 * it is having it readable by anyone who guesses the URL.
 */
@RestController
@RequestMapping("/api")
public class OfferLeadController {

    private final OfferLeadService service;

    @Value("${app.admin.api-key:1234}")
    private String adminApiKey;

    public OfferLeadController(OfferLeadService service) {
        this.service = service;
    }

    private void requireAdmin(String providedKey) {
        if (adminApiKey.isBlank() || !adminApiKey.equals(providedKey)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Admin key missing or invalid");
        }
    }

    @PostMapping("/offer-leads")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void capture(@Valid @RequestBody OfferLeadCreate request) {
        service.capture(request.getPhone(), "cart-offer");
    }

    @GetMapping("/admin/offer-leads")
    public List<OfferLeadDto> listAll(
            @RequestHeader(value = "X-Admin-Key", required = false) String adminKey) {
        requireAdmin(adminKey);
        return service.getAllForAdmin();
    }

    @DeleteMapping("/admin/offer-leads/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id,
                       @RequestHeader(value = "X-Admin-Key", required = false) String adminKey) {
        requireAdmin(adminKey);
        service.delete(id);
    }
}
