package fr.guichet.reservation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withResourceNotFound;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.UUID;

import fr.guichet.reservation.catalogue.CatalogueClient;
import fr.guichet.reservation.catalogue.CatalogueIndisponibleException;
import fr.guichet.reservation.commun.IntrouvableException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.restclient.test.autoconfigure.RestClientTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;

/** Le format attendu du catalogue, avec des champs en plus qui doivent être ignorés. */
@RestClientTest(components = CatalogueClient.class, properties = "guichet.catalogue.url=http://catalogue")
class CatalogueClientTest {

    private static final UUID ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final String ADRESSE = "http://catalogue/api/v1/seances/" + ID;

    @Autowired
    CatalogueClient client;

    @Autowired
    MockRestServiceServer catalogue;

    @Test
    void litUneSeance() {
        catalogue.expect(requestTo(ADRESSE)).andRespond(withSuccess("""
                {"id":"11111111-1111-1111-1111-111111111111","debut":"2099-01-01T19:00:00Z",
                 "lieu":{"id":"22222222-2222-2222-2222-222222222222","nom":"Salle Orphée","adresse":"21 bd du Cadran",
                         "codePostal":"75009","ville":"Paris","capacite":940,"rangs":10,"placesParRang":12},
                 "tarifs":[{"id":"33333333-3333-3333-3333-333333333333","libelle":"Carré d'or","prixCentimes":4200,
                            "rangDebut":null,"rangFin":3}],
                 "evenement":{"slug":"x","titre":"X","artiste":"Y","genre":"THEATRE","statut":"PUBLIE"}}""",
                MediaType.APPLICATION_JSON));
        var seance = client.seance(ID);
        assertThat(seance.lieu().placesParRang()).isEqualTo(12);
        assertThat(seance.evenement().statut()).isEqualTo("PUBLIE");
        assertThat(seance.tarifs().getFirst().couvre(3)).isTrue();
        assertThat(seance.tarifs().getFirst().couvre(4)).isFalse();
    }

    @Test
    void distingueAbsenceEtPanne() {
        catalogue.expect(requestTo(ADRESSE)).andRespond(withResourceNotFound());
        assertThatThrownBy(() -> client.seance(ID)).isInstanceOf(IntrouvableException.class);
        catalogue.reset();
        catalogue.expect(requestTo(ADRESSE)).andRespond(withServerError());
        assertThatThrownBy(() -> client.seance(ID)).isInstanceOf(CatalogueIndisponibleException.class);
    }
}
