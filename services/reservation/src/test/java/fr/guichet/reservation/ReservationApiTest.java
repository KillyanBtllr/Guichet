package fr.guichet.reservation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeast;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

import com.jayway.jsonpath.JsonPath;
import fr.guichet.reservation.billet.EnvoiNotifications;
import fr.guichet.reservation.billet.ReservationService;
import fr.guichet.reservation.catalogue.CatalogueClient;
import fr.guichet.reservation.catalogue.SeanceCatalogue;
import fr.guichet.reservation.commun.IntrouvableException;
import fr.guichet.reservation.notification.NotificationClient;
import fr.guichet.reservation.paiement.PaiementIndisponibleException;
import fr.guichet.reservation.paiement.PaiementStripe;
import fr.guichet.reservation.paiement.PaiementStripe.Avancement;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.micrometer.metrics.test.autoconfigure.AutoConfigureMetrics;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.web.client.ResourceAccessException;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.json.JsonMapper;

/** Toute la pile sur un vrai PostgreSQL. Seuls les services extérieurs sont simulés. */
@SpringBootTest(properties = "guichet.taches-de-fond=false")
@AutoConfigureMockMvc
@AutoConfigureMetrics
@Testcontainers
class ReservationApiTest {

    private static final UUID CARRE_OR = UUID.randomUUID();
    private static final UUID PLEIN = UUID.randomUUID();

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:18-alpine");

    @Autowired
    MockMvc api;

    @Autowired
    JsonMapper json;

    @MockitoBean
    CatalogueClient catalogue;

    /** Inactif par défaut : sans clé Stripe, on paie sur place. */
    @MockitoBean
    PaiementStripe stripe;

    @MockitoBean
    NotificationClient messagerie;

    @Autowired
    EnvoiNotifications envoi;

    @Autowired
    ReservationService service;

    @Autowired
    JdbcClient jdbc;

    /** Une séance neuve par test : les places des uns ne gênent pas les autres. */
    private UUID seance;

    @BeforeEach
    void preparer() {
        jdbc.sql("delete from reservation").update();
        seance = seance("PUBLIE", Instant.now().plus(Duration.ofDays(3)));
    }

    @Test
    void metriquesPourPrometheus() throws Exception {
        doThrow(new ResourceAccessException("en panne")).when(messagerie).envoyer(any());
        reserver(place(5, 1)).andExpect(status().isCreated());
        envoi.envoyer();
        api.perform(get("/actuator/prometheus"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("guichet_reservations{statut=\"CONFIRMEE\"} 1.0")))
                .andExpect(content().string(containsString("guichet_reservations{statut=\"ANNULEE\"} 0.0")))
                .andExpect(content().string(containsString("guichet_emails_en_echec 1.0")));
        api.perform(get("/actuator/env")).andExpect(status().isNotFound());
    }

    @Test
    void reserverPuisRetrouverSonBillet() throws Exception {
        var reponse = reserver("""
                {"rang":5,"numero":4,"tarifId":"%s"},{"rang":1,"numero":3,"tarifId":"%s"}"""
                .formatted(PLEIN, CARRE_OR))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.titre").value("Les Heures pâles"))
                .andExpect(jsonPath("$.totalCentimes").value(7000))
                .andExpect(jsonPath("$.places", hasSize(2)))
                .andExpect(jsonPath("$.places[0].rang").value(1))
                .andExpect(content().string(not(containsString("exemple.fr"))))
                .andReturn().getResponse().getContentAsString();
        String code = JsonPath.read(reponse, "$.code");
        assertThat(code).hasSize(10);

        // Un code recopié à la main, en minuscules et avec un tiret, doit fonctionner.
        var saisi = code.substring(0, 5).toLowerCase() + "-" + code.substring(5);
        api.perform(get("/api/v1/reservations/" + saisi))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nom").value("Camille Roy"))
                .andExpect(jsonPath("$.statut").value("CONFIRMEE"))
                .andExpect(jsonPath("$.places[1].rang").value(5));
        api.perform(get("/api/v1/seances/" + seance + "/disponibilite"))
                .andExpect(jsonPath("$.placesPrises", hasSize(2)))
                .andExpect(jsonPath("$.placesPrises[0].numero").value(3));
        api.perform(get("/api/v1/reservations/ABCDEFGHJK")).andExpect(status().isNotFound());
    }

    @Test
    void unePlaceDejaPriseEstRefuseeSansRienReserver() throws Exception {
        reserver(place(5, 4)).andExpect(status().isCreated());
        reserver(place(5, 3) + "," + place(5, 4))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Cette place vient d'être prise : E4"))
                .andExpect(jsonPath("$.places", hasSize(1)))
                .andExpect(jsonPath("$.places[0].numero").value(4));
        api.perform(get("/api/v1/seances/" + seance + "/disponibilite")).andExpect(jsonPath("$.placesPrises", hasSize(1)));
    }

    @Test
    void deuxValidationsSimultaneesUneSeuleGagne() throws Exception {
        try (var fils = Executors.newFixedThreadPool(8)) {
            // Une demande sur deux cite les places dans l'ordre inverse, pour provoquer un blocage croisé.
            var demandes = java.util.stream.IntStream.range(0, 8)
                    .<Callable<Integer>>mapToObj(i -> () -> reserver(
                            i % 2 == 0 ? place(6, 1) + "," + place(6, 2) : place(6, 2) + "," + place(6, 1))
                            .andReturn().getResponse().getStatus())
                    .toList();
            var statuts = fils.invokeAll(demandes).stream().map(f -> f.resultNow()).sorted().toList();
            assertThat(statuts).containsExactly(201, 409, 409, 409, 409, 409, 409, 409);
        }
        api.perform(get("/api/v1/seances/" + seance + "/disponibilite")).andExpect(jsonPath("$.placesPrises", hasSize(2)));
    }

    @Test
    void annulerLibereLaPlace() throws Exception {
        String code = JsonPath.read(reserver(place(7, 7)).andReturn().getResponse().getContentAsString(), "$.code");

        annuler(code, "autre@exemple.fr").andExpect(status().isUnprocessableContent());
        annuler(code, "CAMILLE@exemple.fr").andExpect(status().isOk()).andExpect(jsonPath("$.statut").value("ANNULEE"));
        annuler(code, "camille@exemple.fr").andExpect(status().isOk());

        api.perform(get("/api/v1/seances/" + seance + "/disponibilite")).andExpect(jsonPath("$.placesPrises", hasSize(0)));
        reserver(place(7, 7)).andExpect(status().isCreated());
        api.perform(get("/api/v1/reservations/" + code))
                .andExpect(jsonPath("$.statut").value("ANNULEE"))
                .andExpect(jsonPath("$.places", hasSize(1)));
    }

    @Test
    void reglesDeReservation() throws Exception {
        // Le rang 1 est en carré d'or : le plein tarif, moins cher, n'y donne pas droit.
        reserver(place(1, 1)).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value("Ce tarif ne s'applique pas à la place A1"));
        reserver(place(11, 1)).andExpect(status().isUnprocessableContent());
        reserver(place(5, 13)).andExpect(status().isUnprocessableContent());
        reserver(place(5, 1) + "," + place(5, 1)).andExpect(status().isUnprocessableContent());

        seance = seance("ANNULE", Instant.now().plus(Duration.ofDays(3)));
        reserver(place(5, 1)).andExpect(status().isUnprocessableContent());
        seance = seance("PUBLIE", Instant.now().minus(Duration.ofMinutes(1)));
        reserver(place(5, 1)).andExpect(status().isUnprocessableContent());

        when(catalogue.seance(any())).thenThrow(new IntrouvableException("Aucune séance"));
        reserver(place(5, 1)).andExpect(status().isNotFound());
    }

    @Test
    void formulaireInvalide() throws Exception {
        api.perform(post("/api/v1/reservations").contentType(MediaType.APPLICATION_JSON).content("""
                        {"seanceId":"%s","nom":" ","email":"pas-un-email","places":[]}""".formatted(seance)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.champs[*].champ", hasItem("nom")))
                .andExpect(jsonPath("$.champs[*].champ", hasItem("email")))
                .andExpect(jsonPath("$.champs[*].champ", hasItem("places")));
        var sept = String.join(",", java.util.stream.IntStream.rangeClosed(1, 7).mapToObj(n -> place(5, n)).toList());
        reserver(sept).andExpect(status().isBadRequest());
    }

    @Test
    void payerEnLigneConfirmePuisAnnulerRembourse() throws Exception {
        paiementEnLigne();
        String code = JsonPath.read(reserver(place(5, 1) + "," + place(5, 2))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.statut").value("EN_ATTENTE"))
                .andExpect(jsonPath("$.paiementUrl").value("https://stripe.exemple/cs_1"))
                .andReturn().getResponse().getContentAsString(), "$.code");
        // Les places sont bloquées pendant le paiement, et rien n'est encore annoncé.
        reserver(place(5, 1)).andExpect(status().isConflict());
        assertThat(emails()).isEmpty();

        when(stripe.etat("cs_1")).thenReturn(new PaiementStripe.Etat(Avancement.PAYE, "pi_1"));
        for (int i = 0; i < 2; i++) {
            api.perform(get("/api/v1/reservations/" + code))
                    .andExpect(jsonPath("$.statut").value("CONFIRMEE"))
                    .andExpect(jsonPath("$.payee").value(true))
                    .andExpect(jsonPath("$.paiementUrl").isEmpty());
        }
        assertThat(emails()).containsExactly("CONFIRMATION");

        annuler(code, "camille@exemple.fr").andExpect(status().isOk());
        verify(stripe, times(1)).rembourser(any(), eq("pi_1"));
        assertThat(emails()).containsExactly("ANNULATION");
        reserver(place(5, 1)).andExpect(status().isCreated());
    }

    @Test
    void leFormulaireIntegreNeSOuvreQuePendantLAttente() throws Exception {
        paiementEnLigne();
        when(stripe.clePublique()).thenReturn("pk_test_1");
        when(stripe.ouvrir(any(), any(), any(), any(), any()))
                .thenReturn(new PaiementStripe.Page("cs_1", null, "cs_1_secret"));
        String code = JsonPath.read(reserver(place(5, 1))
                .andExpect(jsonPath("$.paiementUrl").isEmpty())
                .andExpect(jsonPath("$.paiementSecret").value("cs_1_secret"))
                .andExpect(jsonPath("$.clePublique").value("pk_test_1"))
                .andReturn().getResponse().getContentAsString(), "$.code");
        // En rechargeant la page, l'acheteur retrouve le même formulaire.
        api.perform(get("/api/v1/reservations/" + code)).andExpect(jsonPath("$.paiementSecret").value("cs_1_secret"));

        when(stripe.etat("cs_1")).thenReturn(new PaiementStripe.Etat(Avancement.PAYE, "pi_1"));
        api.perform(get("/api/v1/reservations/" + code))
                .andExpect(jsonPath("$.statut").value("CONFIRMEE"))
                .andExpect(jsonPath("$.paiementSecret").isEmpty())
                .andExpect(jsonPath("$.clePublique").isEmpty());
    }

    @Test
    void unPaiementExpireLibereLesPlaces() throws Exception {
        paiementEnLigne();
        reserver(place(5, 1)).andExpect(status().isCreated());
        // L'acheteur a fermé son navigateur : c'est la tâche de fond qui s'en aperçoit.
        service.suivrePaiements();
        reserver(place(5, 1)).andExpect(status().isConflict());
        when(stripe.etat("cs_1")).thenReturn(new PaiementStripe.Etat(Avancement.EXPIRE, null));
        service.suivrePaiements();
        reserver(place(5, 1)).andExpect(status().isCreated());
        assertThat(emails()).isEmpty();
    }

    @Test
    void renoncerAvantDePayerFermeLaPageStripe() throws Exception {
        paiementEnLigne();
        String code = JsonPath.read(reserver(place(5, 1)).andReturn().getResponse().getContentAsString(), "$.code");
        annuler(code, "camille@exemple.fr").andExpect(jsonPath("$.statut").value("ANNULEE"));
        verify(stripe).fermer("cs_1");
        verify(stripe, never()).rembourser(any(), any());
        assertThat(emails()).isEmpty();
    }

    @Test
    void stripeEnPanneNeBloqueAucunePlace() throws Exception {
        paiementEnLigne();
        when(stripe.ouvrir(any(), any(), any(), any(), any())).thenThrow(mock(PaiementIndisponibleException.class));
        reserver(place(5, 1)).andExpect(status().isServiceUnavailable());
        api.perform(get("/api/v1/seances/" + seance + "/disponibilite"))
                .andExpect(jsonPath("$.placesPrises", hasSize(0)))
                .andExpect(jsonPath("$.paiementEnLigne").value(true));
    }

    @Test
    void unEmailEnEchecEstRetente() throws Exception {
        doThrow(new ResourceAccessException("en panne")).when(messagerie).envoyer(any());
        reserver(place(5, 1)).andExpect(status().isCreated());
        envoi.envoyer();
        envoi.envoyer();
        verify(messagerie, times(1)).envoyer(any());

        reset(messagerie);
        jdbc.sql("update notification set prevue_le = now() where essais > 0").update();
        assertThat(emails()).containsExactly("CONFIRMATION");
        // Le rappel reste programmé pour la veille du spectacle.
        assertThat(jdbc.sql("""
                select count(*) from notification n join reservation r on r.id = n.reservation_id
                where r.seance_id = :seance and n.type = 'RAPPEL' and n.envoyee_le is null
                  and n.prevue_le = r.debut - interval '1 day'""").param("seance", seance)
                .query(Integer.class).single()).isEqualTo(1);
    }

    @Test
    void sondesKubernetes() throws Exception {
        api.perform(get("/actuator/health/liveness")).andExpect(status().isOk());
        api.perform(get("/actuator/health/readiness")).andExpect(status().isOk());
    }

    private void paiementEnLigne() {
        when(stripe.actif()).thenReturn(true);
        when(stripe.ouvrir(any(), any(), any(), any(), any()))
                .thenReturn(new PaiementStripe.Page("cs_1", "https://stripe.exemple/cs_1", null));
        when(stripe.etat(any())).thenReturn(new PaiementStripe.Etat(Avancement.OUVERT, null));
    }

    /** Envoie ce qui attend et renvoie les types d'emails partis. */
    private List<String> emails() {
        clearInvocations(messagerie);
        envoi.envoyer();
        var messages = ArgumentCaptor.forClass(Object.class);
        verify(messagerie, atLeast(0)).envoyer(messages.capture());
        return messages.getAllValues().stream()
                .map(m -> JsonPath.<String>read(json.writeValueAsString(m), "$.type")).toList();
    }

    private static String place(int rang, int numero) {
        return """
                {"rang":%d,"numero":%d,"tarifId":"%s"}""".formatted(rang, numero, PLEIN);
    }

    private ResultActions reserver(String places) throws Exception {
        return api.perform(post("/api/v1/reservations").contentType(MediaType.APPLICATION_JSON).content("""
                {"seanceId":"%s","nom":"Camille Roy","email":"camille@exemple.fr","places":[%s]}"""
                .formatted(seance, places)));
    }

    private ResultActions annuler(String code, String email) throws Exception {
        return api.perform(post("/api/v1/reservations/" + code + "/annulation")
                .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"" + email + "\"}"));
    }

    /** Salle de 10 rangs de 12 : carré d'or sur les rangs 1 à 3, plein tarif derrière. */
    private UUID seance(String statut, Instant debut) {
        var id = UUID.randomUUID();
        when(catalogue.seance(id)).thenReturn(new SeanceCatalogue(id, debut,
                new SeanceCatalogue.Lieu("Salle Orphée", "21 boulevard du Cadran", "75009", "Paris", 10, 12),
                List.of(new SeanceCatalogue.Tarif(CARRE_OR, "Carré d'or", 4200, null, 3),
                        new SeanceCatalogue.Tarif(PLEIN, "Plein tarif", 2800, 4, null)),
                new SeanceCatalogue.Evenement("Les Heures pâles", "Compagnie du Contrejour", statut)));
        return id;
    }
}
