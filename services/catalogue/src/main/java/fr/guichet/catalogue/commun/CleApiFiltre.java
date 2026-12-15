package fr.guichet.catalogue.commun;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Exige l'en-tête X-API-Key. Sans clé configurée, l'administration reste fermée.
 * À remplacer par de vrais comptes quand le service d'authentification existera.
 */
class CleApiFiltre extends OncePerRequestFilter {

    private final byte[] cle;

    CleApiFiltre(String cle) {
        this.cle = cle.getBytes(StandardCharsets.UTF_8);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest requete, HttpServletResponse reponse, FilterChain suite)
            throws ServletException, IOException {
        var recue = requete.getHeader("X-API-Key");
        if (cle.length > 0 && recue != null
                && MessageDigest.isEqual(cle, recue.getBytes(StandardCharsets.UTF_8))) {
            suite.doFilter(requete, reponse);
            return;
        }
        reponse.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        reponse.setContentType("application/problem+json");
        reponse.setCharacterEncoding("UTF-8");
        reponse.getWriter().write("""
                {"title":"Unauthorized","status":401,"detail":"Clé d'API absente ou invalide"}""");
    }
}
