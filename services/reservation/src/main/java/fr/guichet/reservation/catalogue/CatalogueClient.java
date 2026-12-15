package fr.guichet.reservation.catalogue;

import java.util.UUID;

import fr.guichet.reservation.commun.IntrouvableException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Le catalogue reste seul maître des séances, des plans et des prix : on les lui demande à chaque réservation. */
@Component
public class CatalogueClient {

    private final RestClient client;

    CatalogueClient(RestClient.Builder constructeur, @Value("${guichet.catalogue.url}") String url) {
        this.client = constructeur.baseUrl(url).build();
    }

    public SeanceCatalogue seance(UUID id) {
        try {
            return client.get().uri("/api/v1/seances/{id}", id).retrieve().body(SeanceCatalogue.class);
        } catch (HttpClientErrorException.NotFound e) {
            throw new IntrouvableException("Aucune séance " + id);
        } catch (RestClientException e) {
            throw new CatalogueIndisponibleException(e);
        }
    }
}
