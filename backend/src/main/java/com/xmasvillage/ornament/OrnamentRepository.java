package com.xmasvillage.ornament;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface OrnamentRepository extends JpaRepository<Ornament, Long> {

	/** 최신 400개 (트리에 보이는 최대 개수) */
	List<Ornament> findTop400ByOrderByIdDesc();
}
