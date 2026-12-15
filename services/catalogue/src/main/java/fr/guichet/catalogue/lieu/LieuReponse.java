package fr.guichet.catalogue.lieu;

import java.util.UUID;

public record LieuReponse(UUID id, String nom, String adresse, String codePostal, String ville, int capacite) {

    public static LieuReponse de(Lieu l) {
        return new LieuReponse(l.getId(), l.getNom(), l.getAdresse(), l.getCodePostal(), l.getVille(),
                l.getCapacite());
    }
}
