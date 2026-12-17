package fr.guichet.catalogue;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.micrometer.metrics.test.autoconfigure.AutoConfigureMetrics;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** Toute la pile, sur un vrai PostgreSQL, avec le catalogue de démonstration. */
@SpringBootTest(properties = "guichet.admin.cle-api=cle-de-test")
@AutoConfigureMockMvc
@AutoConfigureMetrics
@ActiveProfiles("demo")
@Testcontainers
class CatalogueApiTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:18-alpine");

    @Autowired
    MockMvc api;

    @Test
    void metriquesPourPrometheus() throws Exception {
        api.perform(get("/actuator/prometheus"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("jvm_memory_used_bytes")));
        api.perform(get("/actuator/env")).andExpect(status().isNotFound());
    }

    @Test
    void listeTrieeParDateSansBrouillon() throws Exception {
        api.perform(get("/api/v1/evenements?taille=50"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(13))
                .andExpect(jsonPath("$.contenu[0].slug").value("je-vous-rappelle"))
                .andExpect(jsonPath("$.contenu[0].villes", contains("Nantes", "Paris")))
                .andExpect(jsonPath("$.contenu[0].prixMinCentimes").value(1800))
                .andExpect(jsonPath("$.contenu[*].slug", not(hasItem("brouillon-saison-prochaine"))));
    }

    @Test
    void filtresCombines() throws Exception {
        api.perform(get("/api/v1/evenements").param("genre", "OPERA").param("ville", "Marseille"))
                .andExpect(jsonPath("$.contenu[*].slug", contains("la-dame-de-sel")));
        api.perform(get("/api/v1/evenements").param("q", "HEURES pales"))
                .andExpect(jsonPath("$.contenu[*].slug", contains("les-heures-pales")));
        api.perform(get("/api/v1/evenements").param("q", "%"))
                .andExpect(jsonPath("$.contenu", hasSize(0)));
        api.perform(get("/api/v1/evenements").param("genre", "DANSE"))
                .andExpect(jsonPath("$.contenu[*].genre", everyItem(is("DANSE"))));
        api.perform(get("/api/v1/evenements").param("aLaUne", "true"))
                .andExpect(jsonPath("$.total").value(4));
    }

    @Test
    void pagination() throws Exception {
        api.perform(get("/api/v1/evenements?taille=5&page=2"))
                .andExpect(jsonPath("$.contenu", hasSize(3)))
                .andExpect(jsonPath("$.pages").value(3));
        api.perform(get("/api/v1/evenements?taille=0")).andExpect(status().isBadRequest());
        api.perform(get("/api/v1/evenements?genre=CIRQUE")).andExpect(status().isBadRequest());
    }

    @Test
    void detailAvecSeancesEtTarifs() throws Exception {
        api.perform(get("/api/v1/evenements/la-dame-de-sel"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.seances", hasSize(3)))
                .andExpect(jsonPath("$.seances[0].lieu.ville").value("Marseille"))
                .andExpect(jsonPath("$.seances[0].tarifs[0].prixCentimes").value(9500));
        api.perform(get("/api/v1/evenements/brouillon-saison-prochaine")).andExpect(status().isNotFound());
        api.perform(get("/api/v1/evenements/inconnu")).andExpect(status().isNotFound());
    }

    @Test
    void seanceAvecPlanEtZonesDePrix() throws Exception {
        var detail = api.perform(get("/api/v1/evenements/la-dame-de-sel")).andReturn().getResponse()
                .getContentAsString();
        String id = JsonPath.read(detail, "$.seances[0].id");
        api.perform(get("/api/v1/seances/" + id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.evenement.slug").value("la-dame-de-sel"))
                .andExpect(jsonPath("$.evenement.statut").value("PUBLIE"))
                .andExpect(jsonPath("$.lieu.rangs").value(14))
                .andExpect(jsonPath("$.lieu.placesParRang").value(14))
                .andExpect(jsonPath("$.tarifs[1].libelle").value("Premier balcon"))
                .andExpect(jsonPath("$.tarifs[1].rangDebut").value(7))
                .andExpect(jsonPath("$.tarifs[1].rangFin").value(10));
        api.perform(get("/api/v1/seances/00000000-0000-0000-0000-000000000000")).andExpect(status().isNotFound());
        api.perform(get("/api/v1/seances/pas-un-uuid")).andExpect(status().isBadRequest());
    }

    @Test
    void administrationFermeeSansCle() throws Exception {
        api.perform(get("/api/v1/admin/evenements")).andExpect(status().isUnauthorized());
        api.perform(get("/api/v1/admin/evenements").header("X-API-Key", "fausse"))
                .andExpect(status().isUnauthorized());
        api.perform(post("/api/v1/admin/lieux")).andExpect(status().isUnauthorized());
    }

    @Test
    void cycleDeVieDUnEvenement() throws Exception {
        api.perform(post("/api/v1/admin/evenements").header("X-API-Key", "cle-de-test")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"titre\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.champs[*].champ", hasItem("titre")));

        var cree = api.perform(post("/api/v1/admin/evenements").header("X-API-Key", "cle-de-test")
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"titre":"Marée haute","artiste":"Test","accroche":"a","description":"d",
                                 "genre":"CONCERT","statut":"PUBLIE","dureeMinutes":60,"aLaUne":false}"""))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.slug").value("maree-haute-2"))
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(cree, "$.id");

        var lieux = api.perform(get("/api/v1/lieux")).andReturn().getResponse().getContentAsString();
        String lieu = JsonPath.read(lieux, "$[0].id");
        api.perform(post("/api/v1/admin/evenements/" + id + "/seances").header("X-API-Key", "cle-de-test")
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"lieuId":"%s","debut":"2099-01-01T19:00:00Z",
                                 "tarifs":[{"libelle":"Unique","prixCentimes":1000}]}""".formatted(lieu)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.seances", hasSize(1)))
                .andExpect(jsonPath("$.seances[0].tarifs[0].prixCentimes").value(1000));
        api.perform(get("/api/v1/evenements/maree-haute-2")).andExpect(status().isOk());

        api.perform(delete("/api/v1/admin/evenements/" + id).header("X-API-Key", "cle-de-test"))
                .andExpect(status().isNoContent());
        api.perform(get("/api/v1/evenements/maree-haute-2")).andExpect(status().isNotFound());
    }

    @Test
    void sondesKubernetes() throws Exception {
        api.perform(get("/actuator/health/liveness")).andExpect(status().isOk());
        api.perform(get("/actuator/health/readiness")).andExpect(status().isOk());
    }
}
