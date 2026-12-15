package fr.guichet.catalogue.evenement;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import fr.guichet.catalogue.commun.IntrouvableException;
import fr.guichet.catalogue.commun.PageReponse;
import fr.guichet.catalogue.commun.Texte;
import fr.guichet.catalogue.lieu.LieuRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Gestion du catalogue : voit aussi les brouillons et les séances passées. */
@Service
@Transactional
public class AdministrationService {

    private final EvenementRepository evenements;
    private final SeanceRepository seances;
    private final LieuRepository lieux;
    private final Clock horloge;

    AdministrationService(EvenementRepository evenements, SeanceRepository seances, LieuRepository lieux,
            Clock horloge) {
        this.evenements = evenements;
        this.seances = seances;
        this.lieux = lieux;
        this.horloge = horloge;
    }

    @Transactional(readOnly = true)
    public PageReponse<EvenementDetail> lister(int page, int taille) {
        var tri = Sort.by(Sort.Direction.DESC, "modifieLe").and(Sort.by("id"));
        return PageReponse.de(evenements.findAll(PageRequest.of(page, taille, tri)).map(this::detail));
    }

    public EvenementDetail creer(EvenementRequete requete) {
        var base = Texte.slug(requete.titre());
        var slug = base;
        for (int n = 2; evenements.existsBySlug(slug); n++) {
            slug = base + "-" + n;
        }
        return detail(evenements.save(new Evenement(slug, requete, horloge.instant())));
    }

    public EvenementDetail modifier(UUID id, EvenementRequete requete) {
        var evenement = trouver(id);
        evenement.modifier(requete, horloge.instant());
        return detail(evenement);
    }

    public void supprimer(UUID id) {
        evenements.delete(trouver(id));
    }

    public EvenementDetail ajouterSeance(UUID id, SeanceRequete requete) {
        var evenement = trouver(id);
        var lieu = lieux.findById(requete.lieuId())
                .orElseThrow(() -> new IntrouvableException("Aucun lieu " + requete.lieuId()));
        var seance = new Seance(evenement, lieu, requete.debut());
        requete.tarifs().forEach(t -> seance.ajouterTarif(t.libelle(), t.prixCentimes()));
        seances.save(seance);
        return detail(evenement);
    }

    public void supprimerSeance(UUID id) {
        seances.delete(seances.findById(id)
                .orElseThrow(() -> new IntrouvableException("Aucune séance " + id)));
    }

    private Evenement trouver(UUID id) {
        return evenements.findById(id).orElseThrow(() -> new IntrouvableException("Aucun événement " + id));
    }

    private EvenementDetail detail(Evenement e) {
        return EvenementDetail.de(e, seances.aVenir(List.of(e.getId()), Instant.EPOCH));
    }
}
