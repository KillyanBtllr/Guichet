package fr.guichet.catalogue.evenement;

import java.time.Instant;
import java.util.Collection;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface EvenementRepository extends JpaRepository<Evenement, UUID> {

    Optional<Evenement> findBySlugAndStatutNot(String slug, Statut statut);

    boolean existsBySlug(String slug);

    /**
     * Événements publiés ayant au moins une séance dans la période, du plus proche au plus lointain.
     * Aucun paramètre n'est nul : une ville vide ou le motif "%" signifient « pas de filtre ».
     */
    @Query(value = """
            select e.id from Seance s join s.evenement e join s.lieu l
            where e.statut = fr.guichet.catalogue.evenement.Statut.PUBLIE
              and s.debut >= :du and s.debut < :au
              and e.genre in :genres
              and (:ville = '' or l.ville = :ville)
              and e.recherche like :motif escape '!'
              and (:uneSeulement = false or e.aLaUne = true)
            group by e.id
            order by min(s.debut), e.id
            """, countQuery = """
            select count(distinct e.id) from Seance s join s.evenement e join s.lieu l
            where e.statut = fr.guichet.catalogue.evenement.Statut.PUBLIE
              and s.debut >= :du and s.debut < :au
              and e.genre in :genres
              and (:ville = '' or l.ville = :ville)
              and e.recherche like :motif escape '!'
              and (:uneSeulement = false or e.aLaUne = true)
            """)
    Page<UUID> chercher(Collection<Genre> genres, String ville, String motif, Instant du, Instant au,
            boolean uneSeulement, Pageable pageable);
}
