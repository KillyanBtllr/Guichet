package fr.guichet.catalogue.evenement;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import fr.guichet.catalogue.commun.IntrouvableException;
import fr.guichet.catalogue.commun.PageReponse;
import fr.guichet.catalogue.commun.Texte;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Consultation publique du catalogue : ne montre que l'à-venir. */
@Service
@Transactional(readOnly = true)
public class CatalogueService {

    private static final ZoneId PARIS = ZoneId.of("Europe/Paris");
    private static final Instant SANS_FIN = Instant.parse("9999-01-01T00:00:00Z");

    private final EvenementRepository evenements;
    private final SeanceRepository seances;
    private final Clock horloge;

    CatalogueService(EvenementRepository evenements, SeanceRepository seances, Clock horloge) {
        this.evenements = evenements;
        this.seances = seances;
        this.horloge = horloge;
    }

    public record Criteres(Genre genre, String ville, String q, LocalDate du, LocalDate au, boolean aLaUne) {
    }

    public PageReponse<EvenementResume> chercher(Criteres c, int page, int taille) {
        var maintenant = horloge.instant();
        var du = c.du() == null ? maintenant : max(maintenant, c.du().atStartOfDay(PARIS).toInstant());
        // La date de fin est incluse : on s'arrête au lendemain minuit.
        var au = c.au() == null ? SANS_FIN : c.au().plusDays(1).atStartOfDay(PARIS).toInstant();
        Set<Genre> genres = c.genre() == null ? EnumSet.allOf(Genre.class) : EnumSet.of(c.genre());

        var ids = evenements.chercher(genres, c.ville() == null ? "" : c.ville().strip(),
                Texte.motifRecherche(c.q()), du, au, c.aLaUne(), PageRequest.of(page, taille));
        var parEvenement = seances.aVenir(ids.getContent(), maintenant).stream()
                .collect(Collectors.groupingBy(s -> s.getEvenement().getId()));

        return PageReponse.de(ids.map(id -> {
            var aVenir = parEvenement.get(id);
            return EvenementResume.de(aVenir.getFirst().getEvenement(), aVenir);
        }));
    }

    public EvenementDetail parSlug(String slug) {
        var evenement = evenements.findBySlugAndStatutNot(slug, Statut.BROUILLON)
                .orElseThrow(() -> new IntrouvableException("Aucun événement « " + slug + " »"));
        return EvenementDetail.de(evenement, seances.aVenir(List.of(evenement.getId()), horloge.instant()));
    }

    public SeanceComplete seance(UUID id) {
        return seances.publique(id).map(SeanceComplete::de)
                .orElseThrow(() -> new IntrouvableException("Aucune séance " + id));
    }

    public List<String> villes() {
        return seances.villesAVenir(horloge.instant());
    }

    private static Instant max(Instant a, Instant b) {
        return a.isAfter(b) ? a : b;
    }
}
