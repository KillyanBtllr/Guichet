package fr.guichet.reservation.billet;

import java.time.Clock;
import java.time.Duration;
import java.util.Comparator;
import java.util.HashSet;
import java.util.UUID;

import fr.guichet.reservation.billet.ReservationRequete.PlaceDemandee;
import fr.guichet.reservation.catalogue.CatalogueClient;
import fr.guichet.reservation.catalogue.SeanceCatalogue;
import fr.guichet.reservation.commun.IntrouvableException;
import fr.guichet.reservation.commun.RegleException;
import fr.guichet.reservation.notification.Notification;
import fr.guichet.reservation.notification.Notification.Type;
import fr.guichet.reservation.notification.NotificationRepository;
import fr.guichet.reservation.paiement.PaiementIndisponibleException;
import fr.guichet.reservation.paiement.PaiementStripe;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Le catalogue et Stripe sont toujours appelés hors transaction : aucune connexion à la base n'attend
 * leur réponse. Les changements de statut se font ensuite sous verrou.
 */
@Service
public class ReservationService {

    private static final Logger log = LoggerFactory.getLogger(ReservationService.class);

    /** Stripe refuse une page de paiement ouverte moins de 30 minutes. */
    private static final Duration DELAI_PAIEMENT = Duration.ofMinutes(31);
    private static final Duration AVANCE_RAPPEL = Duration.ofDays(1);

    private final ReservationRepository reservations;
    private final NotificationRepository notifications;
    private final CatalogueClient catalogue;
    private final PaiementStripe paiement;
    private final Liens liens;
    private final TransactionTemplate transaction;
    private final Clock horloge;

    ReservationService(ReservationRepository reservations, NotificationRepository notifications,
            CatalogueClient catalogue, PaiementStripe paiement, Liens liens, TransactionTemplate transaction,
            Clock horloge) {
        this.reservations = reservations;
        this.notifications = notifications;
        this.catalogue = catalogue;
        this.paiement = paiement;
        this.liens = liens;
        this.transaction = transaction;
        this.horloge = horloge;
    }

    public Disponibilite disponibilite(UUID seance) {
        return new Disponibilite(reservations.placesPrises(seance), paiement.actif());
    }

    public Billet reserver(ReservationRequete requete) {
        var seance = catalogue.seance(requete.seanceId());
        if (!"PUBLIE".equals(seance.evenement().statut())) {
            throw new RegleException("Ce spectacle est annulé");
        }
        if (!seance.debut().isAfter(horloge.instant())) {
            throw new RegleException("Cette séance a déjà commencé");
        }

        var reservation = new Reservation(CodeReservation.nouveau(), seance, requete.nom().strip(),
                requete.email().strip(), horloge.instant());
        // Toujours dans le même ordre : deux demandes croisées s'attendent au lieu de se bloquer l'une l'autre.
        requete.places().stream()
                .sorted(Comparator.comparing(PlaceDemandee::rang).thenComparing(PlaceDemandee::numero))
                .forEach(p -> reservation.ajouter(p.position(), tarif(seance, p)));
        if (requete.places().stream().map(PlaceDemandee::position).distinct().count() < requete.places().size()) {
            throw new RegleException("La même place est demandée deux fois");
        }

        if (!paiement.actif() || reservation.totalCentimes() < PaiementStripe.MINIMUM_CENTIMES) {
            return enregistrer(reservation);
        }
        reservation.attendrePaiement(horloge.instant().plus(DELAI_PAIEMENT));
        enregistrer(reservation);
        return ouvrirPaiement(reservation);
    }

    /** Le billet à jour : si un paiement est attendu, Stripe est interrogé d'abord. */
    public Billet billet(String code) {
        var reservation = trouver(code);
        try {
            return synchroniser(reservation);
        } catch (PaiementIndisponibleException e) {
            log.warn("État du paiement inconnu, le billet reste en attente", e);
            return vu(reservation);
        }
    }

    public Billet annuler(String code, String email) {
        var reservation = trouver(code);
        if (!reservation.getEmail().equalsIgnoreCase(email.strip())) {
            throw new RegleException("Cette adresse ne correspond pas à la réservation");
        }
        if (!reservation.getDebut().isAfter(horloge.instant())) {
            throw new RegleException("Cette séance a déjà commencé, elle ne peut plus être annulée");
        }
        // Le paiement a pu aboutir à l'instant : il faudrait alors rembourser, pas seulement fermer la page.
        var billet = synchroniser(reservation);
        if (billet.statut() == Statut.ANNULEE) {
            return billet;
        }
        if (billet.statut() == Statut.EN_ATTENTE && reservation.getSessionStripe() != null) {
            paiement.fermer(reservation.getSessionStripe());
        } else if (billet.payee()) {
            paiement.rembourser(reservation.getId(), trouver(code).getPaiementStripe());
        }
        return transaction.execute(t -> {
            var r = reservations.verrouiller(reservation.getId());
            if (r.getStatut() != Statut.ANNULEE) {
                boolean annoncee = r.getStatut() == Statut.CONFIRMEE;
                r.annuler();
                notifications.oublier(r.getId());
                if (annoncee) {
                    notifications.save(new Notification(r.getId(), Type.ANNULATION, horloge.instant()));
                }
            }
            return vu(r);
        });
    }

    /** Confirme ce qui a été payé et libère ce qui a expiré, même si l'acheteur n'est pas revenu sur le site. */
    @Scheduled(fixedDelayString = "PT1M")
    public void suivrePaiements() {
        for (var reservation : reservations.enAttente()) {
            try {
                synchroniser(reservation);
            } catch (RuntimeException e) {
                log.warn("Paiement non vérifié pour la réservation {}", reservation.getId(), e);
            }
        }
    }

    private Billet enregistrer(Reservation reservation) {
        try {
            return transaction.execute(t -> {
                var r = reservations.saveAndFlush(reservation);
                if (!r.enAttente()) {
                    annoncer(r);
                }
                return vu(r);
            });
        } catch (DataIntegrityViolationException e) {
            var demandees = new HashSet<>(reservation.getPlaces().stream()
                    .map(p -> new Position(p.getRang(), p.getNumero())).toList());
            var prises = reservations.placesPrises(reservation.getSeanceId()).stream()
                    .filter(demandees::contains).toList();
            if (prises.isEmpty()) {
                throw e;
            }
            throw new PlacesPrisesException(prises);
        }
    }

    private Billet ouvrirPaiement(Reservation reservation) {
        var articles = reservation.getPlaces().stream()
                .map(p -> new PaiementStripe.Article(
                        reservation.getTitre() + ", place " + new Position(p.getRang(), p.getNumero()),
                        p.getTarif() + ", " + reservation.getLieu(), p.getPrixCentimes()))
                .toList();
        try {
            var page = paiement.ouvrir(reservation.getId(), reservation.getEmail(), articles,
                    reservation.getExpireLe(), liens.billet(reservation.getCode()));
            return transaction.execute(t -> {
                var r = reservations.verrouiller(reservation.getId());
                r.ouvrirPaiement(page);
                return vu(r);
            });
        } catch (PaiementIndisponibleException e) {
            transaction.executeWithoutResult(t -> reservations.verrouiller(reservation.getId()).annuler());
            throw e;
        }
    }

    private Billet synchroniser(Reservation reservation) {
        if (!reservation.enAttente()) {
            return vu(reservation);
        }
        var etat = etat(reservation);
        return transaction.execute(t -> {
            var r = reservations.verrouiller(reservation.getId());
            if (r.enAttente()) {
                switch (etat.avancement()) {
                    case PAYE -> {
                        r.payer(etat.paiement(), horloge.instant());
                        annoncer(r);
                    }
                    case EXPIRE -> r.annuler();
                    case OUVERT -> { }
                }
            }
            return vu(r);
        });
    }

    private PaiementStripe.Etat etat(Reservation reservation) {
        if (reservation.getSessionStripe() != null) {
            return paiement.etat(reservation.getSessionStripe());
        }
        // Le service s'est arrêté avant d'obtenir la page de paiement : personne ne pourra jamais la payer.
        boolean abandonnee = reservation.getCreeLe().isBefore(horloge.instant().minus(Duration.ofMinutes(2)));
        return new PaiementStripe.Etat(
                abandonnee ? PaiementStripe.Avancement.EXPIRE : PaiementStripe.Avancement.OUVERT, null);
    }

    private void annoncer(Reservation r) {
        var maintenant = horloge.instant();
        notifications.save(new Notification(r.getId(), Type.CONFIRMATION, maintenant));
        var rappel = r.getDebut().minus(AVANCE_RAPPEL);
        if (rappel.isAfter(maintenant)) {
            notifications.save(new Notification(r.getId(), Type.RAPPEL, rappel));
        }
    }

    private static SeanceCatalogue.Tarif tarif(SeanceCatalogue seance, PlaceDemandee place) {
        if (place.rang() > seance.lieu().rangs() || place.numero() > seance.lieu().placesParRang()) {
            throw new RegleException("La place " + place.position() + " n'existe pas dans cette salle");
        }
        return seance.tarifs().stream()
                .filter(t -> t.id().equals(place.tarifId()) && t.couvre(place.rang()))
                .findFirst()
                .orElseThrow(() -> new RegleException(
                        "Ce tarif ne s'applique pas à la place " + place.position()));
    }

    private Billet vu(Reservation r) {
        return Billet.de(r, paiement.clePublique());
    }

    private Reservation trouver(String code) {
        return reservations.parCode(CodeReservation.normaliser(code))
                .orElseThrow(() -> new IntrouvableException("Aucune réservation avec ce code"));
    }
}
