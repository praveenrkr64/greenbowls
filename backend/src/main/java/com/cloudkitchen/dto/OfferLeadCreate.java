package com.cloudkitchen.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public class OfferLeadCreate {

    // Same shape the checkout form enforces, so one screen cannot store numbers the other
    // would reject.
    @NotBlank
    @Pattern(regexp = "[0-9]{10}", message = "Enter a 10-digit mobile number")
    private String phone;

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
}
