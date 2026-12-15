package fr.guichet.reservation.notification;

import java.time.Clock;
import java.util.function.Function;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClientException;

@Component
public class FileNotifications {

    private static final Logger log = LoggerFactory.getLogger(FileNotifications.class);

    private final NotificationRepository notifications;
    private final NotificationClient client;
    private final Clock horloge;

    FileNotifications(NotificationRepository notifications, NotificationClient client, Clock horloge) {
        this.notifications = notifications;
        this.client = client;
        this.horloge = horloge;
    }

    /** Renvoie faux quand il n'y a plus rien à envoyer. En cas d'échec, l'email est reporté, jamais perdu. */
    @Transactional
    public boolean traiterProchaine(Function<Notification, ?> message) {
        var prochaine = notifications.prochaine(horloge.instant());
        prochaine.ifPresent(n -> {
            try {
                client.envoyer(message.apply(n));
                n.envoyee(horloge.instant());
            } catch (RestClientException e) {
                n.reporter(horloge.instant());
                log.warn("Email {} non envoyé, essai {} : {}", n.getId(), n.getEssais(), e.getMessage());
            }
        });
        return prochaine.isPresent();
    }
}
