package fr.guichet.reservation.billet;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface ReservationRepository extends JpaRepository<Reservation, UUID> {

    @Query("select r from Reservation r left join fetch r.places where r.code = :code")
    Optional<Reservation> parCode(String code);

    /** Un seul changement de statut à la fois sur une même réservation. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Reservation r where r.id = :id")
    Reservation verrouiller(UUID id);

    @Query("select r from Reservation r where r.statut = fr.guichet.reservation.billet.Statut.EN_ATTENTE")
    List<Reservation> enAttente();

    long countByStatut(Statut statut);

    @Query("""
            select new fr.guichet.reservation.billet.Position(p.rang, p.numero) from Place p
            where p.seanceId = :seance and p.active order by p.rang, p.numero
            """)
    List<Position> placesPrises(UUID seance);
}
