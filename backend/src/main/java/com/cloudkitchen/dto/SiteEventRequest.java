package com.cloudkitchen.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// What the browser posts. No personal data: visitorId is a random id the browser made up.
public class SiteEventRequest {

    @NotBlank
    @Size(max = 64)
    private String visitorId;

    @NotBlank
    @Size(max = 32)
    private String eventType;

    @Size(max = 300)
    private String path;

    @Size(max = 200)
    private String itemName;

    public String getVisitorId() { return visitorId; }
    public void setVisitorId(String visitorId) { this.visitorId = visitorId; }

    public String getEventType() { return eventType; }
    public void setEventType(String eventType) { this.eventType = eventType; }

    public String getPath() { return path; }
    public void setPath(String path) { this.path = path; }

    public String getItemName() { return itemName; }
    public void setItemName(String itemName) { this.itemName = itemName; }
}
