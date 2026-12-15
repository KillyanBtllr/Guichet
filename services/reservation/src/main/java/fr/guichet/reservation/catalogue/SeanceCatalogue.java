package fr.guichet.reservation.catalogue;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** La part du catalogue utile à une réservation. Les autres champs reçus sont ignorés. */
public record SeanceCatalogue(UUID id, Instant debut, Lieu lieu, List<Tarif> tarifs, Evenement evenement) {

    public record Lieu(String nom, String adresse, String codePostal, String ville, int rangs, int placesParRang) {
    }

    public record Tarif(UUID id, String libelle, int prixCentimes, Integer rangDebut, Integer rangFin) {

        public boolean couvre(int rang) {
            return (rangDebut == null || rang >= rangDebut) && (rangFin == null || rang <= rangFin);
        }
    }

    public record Evenement(String titre, String artiste, String statut) {
    }
}
