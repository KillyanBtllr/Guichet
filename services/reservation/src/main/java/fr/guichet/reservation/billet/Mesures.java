package fr.guichet.reservation.billet;

import fr.guichet.reservation.notification.NotificationRepository;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.binder.MeterBinder;
import org.springframework.stereotype.Component;

/** Chiffres relus dans la base à chaque passage de Prometheus : un redémarrage ne les remet pas à zéro. */
@Component
class Mesures implements MeterBinder {

    private final ReservationRepository reservations;
    private final NotificationRepository notifications;

    Mesures(ReservationRepository reservations, NotificationRepository notifications) {
        this.reservations = reservations;
        this.notifications = notifications;
    }

    @Override
    public void bindTo(MeterRegistry registre) {
        for (var statut : Statut.values()) {
            Gauge.builder("guichet.reservations", reservations, r -> r.countByStatut(statut))
                    .description("Réservations enregistrées, par statut")
                    .tag("statut", statut.name())
                    .register(registre);
        }
        Gauge.builder("guichet.emails.en.echec", notifications, NotificationRepository::enEchec)
                .description("Emails refusés au moins une fois et toujours pas partis")
                .register(registre);
    }
}
