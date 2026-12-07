package com.cloudkitchen.repository;

import com.cloudkitchen.entity.Category;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CategoryRepository extends JpaRepository<Category, Long> {
    List<Category> findAllByOrderByNameAsc();

    /** Menu display order: lowest sortOrder first, name as the tiebreak. */
    List<Category> findAllByOrderBySortOrderAscNameAsc();
}
