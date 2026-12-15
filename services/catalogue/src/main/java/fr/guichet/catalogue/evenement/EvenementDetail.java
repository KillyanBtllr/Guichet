package fr.guichet.catalogue.evenement;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import fr.guichet.catalogue.lieu.LieuReponse;

public record EvenementDetail(
        UUID id,
        String slug,
        String titre,
        String artiste,
        String accroche,
        String description,
        Genre genre,
        Statut statut,
        int dureeMinutes,
        boolean aLaUne,
        List<SeanceDetail> seances) {

    public record SeanceDetail(UUID id, Instant debut, LieuReponse lieu, List<TarifDetail> tarifs) {

        static SeanceDetail de(Seance s) {
            return new SeanceDetail(s.getId(), s.getDebut(), LieuReponse.de(s.getLieu()),
                    s.getTarifs().stream()
                            .map(t -> new TarifDetail(t.getId(), t.getLibelle(), t.getPrixCentimes()))
                            .toList());
        }
    }

    public record TarifDetail(UUID id, String libelle, int prixCentimes) {
    }

    static EvenementDetail de(Evenement e, List<Seance> seances) {
        return new EvenementDetail(e.getId(), e.getSlug(), e.getTitre(), e.getArtiste(), e.getAccroche(),
                e.getDescription(), e.getGenre(), e.getStatut(), e.getDureeMinutes(), e.isALaUne(),
                seances.stream().map(SeanceDetail::de).toList());
    }
}
