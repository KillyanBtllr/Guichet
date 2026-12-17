package fr.guichet.reservation.notification;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface NotificationRepository extends JpaRepository<Notification, UUID> {

    /** « skip locked » : deux instances du service ne prennent jamais le même email. */
    @Query(nativeQuery = true, value = """
            select * from notification
            where envoyee_le is null and prevue_le <= :maintenant and essais < 30
            order by prevue_le limit 1 for update skip locked
            """)
    Optional<Notification> prochaine(Instant maintenant);

    @Query("select count(n) from Notification n where n.envoyeeLe is null and n.essais > 0")
    long enEchec();

    @Modifying
    @Query("delete from Notification n where n.reservationId = :reservation and n.envoyeeLe is null")
    void oublier(UUID reservation);
}
