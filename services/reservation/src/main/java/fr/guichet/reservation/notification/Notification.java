package fr.guichet.reservation.notification;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "notification")
public class Notification {

    public enum Type {
        CONFIRMATION, RAPPEL, ANNULATION
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private UUID reservationId;

    @Enumerated(EnumType.STRING)
    private Type type;

    private Instant prevueLe;
    private Instant envoyeeLe;
    private int essais;

    protected Notification() {
    }

    public Notification(UUID reservationId, Type type, Instant prevueLe) {
        this.reservationId = reservationId;
        this.type = type;
        this.prevueLe = prevueLe;
    }

    void envoyee(Instant maintenant) {
        envoyeeLe = maintenant;
    }

    /** Nouvel essai de plus en plus espacé : 30 secondes, 1 minute, 2 minutes… puis toutes les heures. */
    void reporter(Instant maintenant) {
        essais++;
        var attente = Duration.ofSeconds(15L << Math.min(essais, 8));
        prevueLe = maintenant.plus(attente.compareTo(Duration.ofHours(1)) < 0 ? attente : Duration.ofHours(1));
    }

    public UUID getId() { return id; }
    public UUID getReservationId() { return reservationId; }
    public Type getType() { return type; }
    int getEssais() { return essais; }
}
