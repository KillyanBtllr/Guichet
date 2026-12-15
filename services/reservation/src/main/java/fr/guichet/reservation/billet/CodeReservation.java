package fr.guichet.reservation.billet;

import java.security.SecureRandom;
import java.util.Locale;

/**
 * Le code tient lieu de mot de passe : qui le connaît voit le billet. Il est donc tiré au hasard parmi
 * 31^10 possibilités, sans les caractères qui se confondent (0 et O, 1, I et L).
 */
final class CodeReservation {

    private static final String ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
    private static final int LONGUEUR = 10;
    private static final SecureRandom HASARD = new SecureRandom();

    private CodeReservation() {
    }

    static String nouveau() {
        var code = new StringBuilder(LONGUEUR);
        for (int i = 0; i < LONGUEUR; i++) {
            code.append(ALPHABET.charAt(HASARD.nextInt(ALPHABET.length())));
        }
        return code.toString();
    }

    /** Accepte les minuscules, les espaces et les tirets d'un code recopié à la main. */
    static String normaliser(String saisi) {
        return saisi.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
    }
}
