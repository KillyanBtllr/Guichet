package fr.guichet.reservation.billet;

import java.util.UUID;

import fr.guichet.reservation.notification.FileNotifications;
import fr.guichet.reservation.notification.Notification;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Vide la file des emails à envoyer, en y joignant le billet tel qu'il est au moment de l'envoi. */
@Component
public class EnvoiNotifications {

    /** {@code id} est stable d'un essai à l'autre, pour reconnaître un email envoyé deux fois. */
    record Message(UUID id, Notification.Type type, String email, String lien, Billet billet) {
    }

    private final FileNotifications file;
    private final ReservationRepository reservations;
    private final Liens liens;

    EnvoiNotifications(FileNotifications file, ReservationRepository reservations, Liens liens) {
        this.file = file;
        this.reservations = reservations;
        this.liens = liens;
    }

    @Scheduled(fixedDelayString = "PT5S")
    public void envoyer() {
        while (file.traiterProchaine(this::message)) {
            // Chaque email a sa propre transaction.
        }
    }

    private Message message(Notification n) {
        var r = reservations.findById(n.getReservationId()).orElseThrow();
        return new Message(n.getId(), n.getType(), r.getEmail(), liens.billet(r.getCode()), Billet.de(r, null));
    }
}
