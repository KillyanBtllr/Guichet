package fr.guichet.catalogue.lieu;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface LieuRepository extends JpaRepository<Lieu, UUID> {
}
