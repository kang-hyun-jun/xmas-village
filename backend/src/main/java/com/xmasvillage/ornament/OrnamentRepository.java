package com.xmasvillage.ornament;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface OrnamentRepository extends JpaRepository<Ornament, Long> {

	List<Ornament> findAllByOrderByIdAsc();
}
