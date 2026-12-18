package fr.guichet.reservation.paiement;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.stripe.StripeClient;
import com.stripe.exception.StripeException;
import com.stripe.net.RequestOptions;
import com.stripe.param.RefundCreateParams;
import com.stripe.param.checkout.SessionCreateParams;
import com.stripe.param.checkout.SessionCreateParams.BrandingSettings;
import com.stripe.param.checkout.SessionCreateParams.LineItem;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Le formulaire de carte est affiché par Stripe, dans un cadre sur le site : aucun numéro de carte ne passe par
 * Guichet. Sans clé publique, l'acheteur paie sur une page hébergée par Stripe, puis revient sur le site.
 * L'état d'un paiement est toujours demandé à Stripe. Aucun webhook n'est nécessaire, le service
 * fonctionne donc aussi sur un réseau privé que Stripe ne peut pas joindre.
 */
@Component
public class PaiementStripe {

    /** Montant le plus faible accepté par Stripe en euros. */
    public static final int MINIMUM_CENTIMES = 50;

    public record Article(String nom, String description, int prixCentimes) {
    }

    /** {@code secret} ouvre le formulaire intégré au site, {@code url} la page de Stripe. L'un des deux est vide. */
    public record Page(String session, String url, String secret) {
    }

    public enum Avancement {
        OUVERT, PAYE, EXPIRE
    }

    /** {@code paiement} identifie l'encaissement à rembourser. Vide tant que rien n'est payé. */
    public record Etat(Avancement avancement, String paiement) {
    }

    private final StripeClient stripe;
    private final String clePublique;

    PaiementStripe(@Value("${guichet.stripe.cle}") String cle,
            @Value("${guichet.stripe.cle-publique}") String clePublique, @Value("${guichet.stripe.api}") String api) {
        // Cette clé est envoyée au navigateur : y mettre la clé secrète par erreur la rendrait publique.
        if (!clePublique.isBlank() && !clePublique.strip().startsWith("pk_")) {
            throw new IllegalArgumentException("La clé publique Stripe doit commencer par « pk_ »");
        }
        this.clePublique = clePublique.isBlank() ? null : clePublique.strip();
        this.stripe = cle.isBlank() ? null : StripeClient.builder()
                .setApiKey(cle.strip())
                .setApiBase(api)
                .setConnectTimeout(3_000)
                .setReadTimeout(10_000)
                .setMaxNetworkRetries(1)
                .build();
    }

    public boolean actif() {
        return stripe != null;
    }

    /** Vide si le paiement n'est pas intégré au site. */
    public String clePublique() {
        return clePublique;
    }

    public Page ouvrir(UUID reservation, String email, List<Article> articles, Instant expiration, String retour) {
        var params = SessionCreateParams.builder()
                .setMode(SessionCreateParams.Mode.PAYMENT)
                // Par carte seulement : la réponse est immédiate, contrairement à un prélèvement.
                .addAllowedPaymentMethodType(SessionCreateParams.AllowedPaymentMethodType.CARD)
                .setLocale(SessionCreateParams.Locale.FR)
                .setClientReferenceId(reservation.toString())
                .setCustomerEmail(email)
                .setExpiresAt(expiration.getEpochSecond());
        if (clePublique == null) {
            params.setSuccessUrl(retour).setCancelUrl(retour);
        } else {
            params.setUiMode(SessionCreateParams.UiMode.EMBEDDED_PAGE)
                    .setRedirectOnCompletion(SessionCreateParams.RedirectOnCompletion.NEVER)
                    // Les couleurs du site.
                    .setBrandingSettings(BrandingSettings.builder()
                            .setBackgroundColor("#ffffff")
                            .setButtonColor("#e0101b")
                            .setBorderStyle(BrandingSettings.BorderStyle.RECTANGULAR)
                            .build());
        }
        articles.forEach(a -> params.addLineItem(LineItem.builder()
                .setQuantity(1L)
                .setPriceData(LineItem.PriceData.builder()
                        .setCurrency("eur")
                        .setUnitAmount((long) a.prixCentimes())
                        .setProductData(LineItem.PriceData.ProductData.builder()
                                .setName(a.nom())
                                .setDescription(a.description())
                                .build())
                        .build())
                .build()));
        try {
            var session = client().v1().checkout().sessions().create(params.build(), unique("session", reservation));
            return new Page(session.getId(), session.getUrl(), session.getClientSecret());
        } catch (StripeException e) {
            throw new PaiementIndisponibleException(e);
        }
    }

    public Etat etat(String session) {
        try {
            var s = client().v1().checkout().sessions().retrieve(session);
            if ("paid".equals(s.getPaymentStatus())) {
                return new Etat(Avancement.PAYE, s.getPaymentIntent());
            }
            return new Etat("expired".equals(s.getStatus()) ? Avancement.EXPIRE : Avancement.OUVERT, null);
        } catch (StripeException e) {
            throw new PaiementIndisponibleException(e);
        }
    }

    /** Après cet appel, la page ne peut plus être payée. Échoue si elle vient de l'être. */
    public void fermer(String session) {
        try {
            client().v1().checkout().sessions().expire(session);
        } catch (StripeException e) {
            throw new PaiementIndisponibleException(e);
        }
    }

    /** Peut être rappelé sans risque : une réservation n'est jamais remboursée deux fois. */
    public void rembourser(UUID reservation, String paiement) {
        try {
            client().v1().refunds().create(RefundCreateParams.builder().setPaymentIntent(paiement).build(),
                    unique("remboursement", reservation));
        } catch (StripeException e) {
            throw new PaiementIndisponibleException(e);
        }
    }

    /** La clé a pu être retirée alors que des réservations attendent encore leur paiement ou un remboursement. */
    private StripeClient client() {
        if (stripe == null) {
            throw new PaiementIndisponibleException(new IllegalStateException("Aucune clé Stripe"));
        }
        return stripe;
    }

    private static RequestOptions unique(String operation, UUID reservation) {
        return RequestOptions.builder().setIdempotencyKey(operation + "-" + reservation).build();
    }
}
