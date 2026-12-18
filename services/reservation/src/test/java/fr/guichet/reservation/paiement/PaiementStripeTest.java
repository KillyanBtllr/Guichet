package fr.guichet.reservation.paiement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * Contre stripe-mock, le simulateur officiel : il contrôle l'adresse, le nom et le type de chaque
 * paramètre. Il répond des données fixes, il ne simule donc pas le déroulement d'un paiement.
 */
@Testcontainers
class PaiementStripeTest {

    @Container
    static GenericContainer<?> simulateur = new GenericContainer<>("stripe/stripe-mock:v0.207.0")
            .withExposedPorts(12111);

    @Test
    void lesRequetesSontConformes() {
        var paiement = paiement("sk_test_simulateur");
        assertThat(paiement.actif()).isTrue();
        var page = ouvrir(paiement);
        assertThat(page.session()).isNotBlank();
        assertThat(paiement.etat(page.session()).avancement()).isNotNull();
        paiement.fermer(page.session());
        paiement.rembourser(UUID.randomUUID(), "pi_123");
    }

    @Test
    void leFormulaireIntegreEstConforme() {
        var paiement = paiement("sk_test_simulateur", " pk_test_simulateur ");
        assertThat(paiement.clePublique()).isEqualTo("pk_test_simulateur");
        assertThat(ouvrir(paiement).session()).isNotBlank();
    }

    @Test
    void laCleSecreteNePeutPasDevenirPublique() {
        assertThatThrownBy(() -> paiement("sk_test_simulateur", "sk_test_simulateur"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageNotContaining("sk_test");
    }

    @Test
    void uneCleRefuseeEstSignalee() {
        assertThatThrownBy(() -> ouvrir(paiement("mauvaise_cle"))).isInstanceOf(PaiementIndisponibleException.class);
    }

    @Test
    void sansCleLePaiementEnLigneEstCoupe() {
        var paiement = paiement(" ");
        assertThat(paiement.actif()).isFalse();
        assertThatThrownBy(() -> paiement.etat("cs_test_1")).isInstanceOf(PaiementIndisponibleException.class);
    }

    private static PaiementStripe paiement(String cle) {
        return paiement(cle, "");
    }

    private static PaiementStripe paiement(String cle, String clePublique) {
        return new PaiementStripe(cle, clePublique, "http://" + simulateur.getHost() + ":" + simulateur.getMappedPort(12111));
    }

    private static PaiementStripe.Page ouvrir(PaiementStripe paiement) {
        return paiement.ouvrir(UUID.randomUUID(), "camille@exemple.fr",
                List.of(new PaiementStripe.Article("Les Heures pâles, place E4", "Plein tarif, Salle Orphée", 2800)),
                Instant.now().plus(Duration.ofMinutes(31)), "http://localhost:3000/reservations/ABCDEFGHJK");
    }
}
