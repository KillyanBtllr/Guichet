package fr.guichet.catalogue.evenement;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Ce qu'il faut pour afficher un événement dans une liste. */
public record EvenementResume(
        UUID id,
        String slug,
        String titre,
        String artiste,
        String accroche,
        Genre genre,
        Instant prochaineSeance,
        int nombreSeances,
        List<String> villes,
        Integer prixMinCentimes) {

    /** {@code seances} : séances à venir de l'événement, triées par date, jamais vides. */
    static EvenementResume de(Evenement e, List<Seance> seances) {
        var prixMin = seances.stream()
                .flatMap(s -> s.getTarifs().stream())
                .map(Tarif::getPrixCentimes)
                .min(Integer::compare)
                .orElse(null);
        return new EvenementResume(e.getId(), e.getSlug(), e.getTitre(), e.getArtiste(), e.getAccroche(),
                e.getGenre(), seances.getFirst().getDebut(), seances.size(),
                seances.stream().map(s -> s.getLieu().getVille()).distinct().toList(), prixMin);
    }
}
