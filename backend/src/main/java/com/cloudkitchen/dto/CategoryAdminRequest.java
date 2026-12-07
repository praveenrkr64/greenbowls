package com.cloudkitchen.dto;

import jakarta.validation.constraints.NotBlank;

// Used for both create and update.
public class CategoryAdminRequest {
    @NotBlank
    private String name;

    private String description;

    /** Display order on the customer menu. Null leaves the existing position alone. */
    private Integer sortOrder;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public Integer getSortOrder() { return sortOrder; }
    public void setSortOrder(Integer sortOrder) { this.sortOrder = sortOrder; }
}
