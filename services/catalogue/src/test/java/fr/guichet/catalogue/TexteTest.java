package fr.guichet.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import fr.guichet.catalogue.commun.Texte;
import org.junit.jupiter.api.Test;

class TexteTest {

    @Test
    void slugSansAccentsNiPonctuation() {
        assertThat(Texte.slug("  L'Été à Nîmes ! ")).isEqualTo("l-ete-a-nimes");
        assertThat(Texte.slug("???")).isEqualTo("evenement");
    }

    @Test
    void motifNeutraliseLesJokers() {
        assertThat(Texte.motifRecherche(null)).isEqualTo("%");
        assertThat(Texte.motifRecherche("Pâles")).isEqualTo("%pales%");
        assertThat(Texte.motifRecherche("100%_!")).isEqualTo("%100!%!_!!%");
    }
}
