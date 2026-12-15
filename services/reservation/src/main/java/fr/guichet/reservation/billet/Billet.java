package fr.guichet.reservation.billet;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Une réservation vue par son titulaire. L'email n'y figure pas : il sert à confirmer une annulation.
 * {@code paiementUrl} et {@code expireLe} ne sont remplis que tant que le paiement est attendu.
 */
public record Billet(
        String code,
        Statut statut,
        boolean payee,
        /** Faux si la réservation se règle sur place. */
        boolean paiementEnLigne,
        String paiementUrl,
        Instant expireLe,
        UUID seanceId,
        String nom,
        String titre,
        String artiste,
        String lieu,
        String adresse,
        Instant debut,
        int totalCentimes,
        List<PlaceBillet> places) {

    public record PlaceBillet(int rang, int numero, String tarif, int prixCentimes) {
    }

    static Billet de(Reservation r) {
        return new Billet(r.getCode(), r.getStatut(), r.getPayeeLe() != null, r.getExpireLe() != null,
                r.enAttente() ? r.getPaiementUrl() : null, r.enAttente() ? r.getExpireLe() : null,
                r.getSeanceId(), r.getNom(), r.getTitre(), r.getArtiste(), r.getLieu(), r.getAdresse(), r.getDebut(),
                r.totalCentimes(),
                r.getPlaces().stream()
                        .map(p -> new PlaceBillet(p.getRang(), p.getNumero(), p.getTarif(), p.getPrixCentimes()))
                        .toList());
    }
}
