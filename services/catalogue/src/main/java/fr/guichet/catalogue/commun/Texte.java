package fr.guichet.catalogue.commun;

import java.text.Normalizer;
import java.util.Locale;

public final class Texte {

    private Texte() {
    }

    /** « L'Été à Nîmes ! » devient « l-ete-a-nimes ». */
    public static String slug(String texte) {
        var slug = sansAccents(texte).replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
        return slug.isEmpty() ? "evenement" : slug;
    }

    /** Motif LIKE « contient ». Les caractères spéciaux sont neutralisés par « ! ». */
    public static String motifRecherche(String q) {
        if (q == null || q.isBlank()) {
            return "%";
        }
        return "%" + sansAccents(q.strip()).replaceAll("([!%_])", "!$1") + "%";
    }

    private static String sansAccents(String texte) {
        return Normalizer.normalize(texte, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .toLowerCase(Locale.ROOT);
    }
}
