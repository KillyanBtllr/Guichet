package fr.guichet.catalogue.evenement;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import fr.guichet.catalogue.evenement.EvenementDetail.TarifDetail;
import fr.guichet.catalogue.lieu.LieuReponse;

/** Une séance et son événement : ce qu'il faut pour la réserver. Peut être passée ou annulée. */
public record SeanceComplete(UUID id, Instant debut, LieuReponse lieu, List<TarifDetail> tarifs, Affiche evenement) {

    public record Affiche(String slug, String titre, String artiste, Genre genre, Statut statut) {
    }

    static SeanceComplete de(Seance s) {
        var e = s.getEvenement();
        return new SeanceComplete(s.getId(), s.getDebut(), LieuReponse.de(s.getLieu()),
                s.getTarifs().stream().map(TarifDetail::de).toList(),
                new Affiche(e.getSlug(), e.getTitre(), e.getArtiste(), e.getGenre(), e.getStatut()));
    }
}
