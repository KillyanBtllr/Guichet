package fr.guichet.reservation.notification;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class NotificationClient {

    private final RestClient client;

    NotificationClient(RestClient.Builder constructeur, @Value("${guichet.notification.url}") String url) {
        this.client = constructeur.baseUrl(url).build();
    }

    /** Rend la main une fois l'email accepté par le serveur de messagerie. Toute autre issue est une exception. */
    public void envoyer(Object message) {
        client.post().uri("/api/v1/emails").body(message).retrieve().toBodilessEntity();
    }
}
