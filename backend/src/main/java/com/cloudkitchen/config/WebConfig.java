package com.cloudkitchen.config;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    // Comma-separated list of allowed origins, e.g. https://your-kitchen.vercel.app
    @Value("${app.cors.allowed-origins:http://localhost:3000}")
    private String allowedOrigins;

    @Value("${app.upload.dir:uploads}")
    private String uploadDir;

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        String[] origins = allowedOrigins.split(",");

        // navigator.sendBeacon - which the site analytics uses, because it survives the page
        // being navigated away from - always sends in credentials mode "include". Without
        // allowCredentials the browser rejects the response and the event is lost silently:
        // nothing breaks for the customer, the visit is simply never recorded.
        //
        // Safe with a named origin list, and the API authenticates with the X-Admin-Key header
        // rather than a cookie. It is ILLEGAL with "*" though, and Spring refuses to start - so
        // a deployment whose CORS_ALLOWED_ORIGINS is a wildcard keeps working as before and
        // loses only the analytics, rather than failing to boot.
        boolean wildcard = java.util.Arrays.stream(origins).anyMatch(o -> o.trim().equals("*"));

        registry.addMapping("/api/**")
                .allowedOrigins(origins)
                .allowedMethods("GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(!wildcard);
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(dir);
        } catch (IOException e) {
            throw new IllegalStateException("Couldn't create upload directory: " + dir, e);
        }
        // Path#toUri() only appends the trailing slash a resource location needs when the
        // directory already exists at the time it's called - createDirectories above guarantees that.
        registry.addResourceHandler("/uploads/**").addResourceLocations(dir.toUri().toString());
    }
}
