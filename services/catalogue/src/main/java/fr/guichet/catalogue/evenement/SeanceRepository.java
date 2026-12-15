package fr.guichet.catalogue.evenement;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface SeanceRepository extends JpaRepository<Seance, UUID> {

    @Query("""
            select s from Seance s join fetch s.evenement join fetch s.lieu left join fetch s.tarifs
            where s.evenement.id in :evenements and s.debut >= :depuis
            order by s.debut, s.id
            """)
    List<Seance> aVenir(Collection<UUID> evenements, Instant depuis);

    @Query("""
            select s from Seance s join fetch s.evenement join fetch s.lieu left join fetch s.tarifs
            where s.id = :id and s.evenement.statut <> fr.guichet.catalogue.evenement.Statut.BROUILLON
            """)
    Optional<Seance> publique(UUID id);

    @Query("""
            select distinct l.ville from Seance s join s.lieu l
            where s.evenement.statut = fr.guichet.catalogue.evenement.Statut.PUBLIE and s.debut >= :depuis
            order by l.ville
            """)
    List<String> villesAVenir(Instant depuis);
}
