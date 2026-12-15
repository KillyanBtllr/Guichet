package fr.guichet.catalogue.lieu;

import java.util.UUID;

/** {@code rangs} et {@code placesParRang} décrivent les places numérotées vendues en ligne. */
public record LieuReponse(UUID id, String nom, String adresse, String codePostal, String ville, int capacite,
        int rangs, int placesParRang) {

    public static LieuReponse de(Lieu l) {
        return new LieuReponse(l.getId(), l.getNom(), l.getAdresse(), l.getCodePostal(), l.getVille(),
                l.getCapacite(), l.getRangs(), l.getPlacesParRang());
    }
}
