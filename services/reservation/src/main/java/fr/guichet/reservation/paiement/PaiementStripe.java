package fr.guichet.reservation.paiement;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.stripe.StripeClient;
import com.stripe.exception.StripeException;
import com.stripe.net.RequestOptions;
import com.stripe.param.RefundCreateParams;
import com.stripe.param.checkout.SessionCreateParams;
import com.stripe.param.checkout.SessionCreateParams.LineItem;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Le paiement se fait sur une page hébergée par Stripe : aucun numéro de carte ne passe par Guichet.
 * L'état d'un paiement est toujours demandé à Stripe. Aucun webhook n'est nécessaire, le service
 * fonctionne donc aussi sur un réseau privé que Stripe ne peut pas joindre.
 */
@Component
public class PaiementStripe {

    /** Montant le plus faible accepté par Stripe en euros. */
    public static final int MINIMUM_CENTIMES = 50;

    public record Article(String nom, String description, int prixCentimes) {
    }

    public record Page(String session, String url) {
    }

    public enum Avancement {
        OUVERT, PAYE, EXPIRE
    }

    /** {@code paiement} identifie l'encaissement à rembourser. Vide tant que rien n'est payé. */
    public record Etat(Avancement avancement, String paiement) {
    }

    private final StripeClient stripe;

    PaiementStripe(@Value("${guichet.stripe.cle}") String cle, @Value("${guichet.stripe.api}") String api) {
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

    public Page ouvrir(UUID reservation, String email, List<Article> articles, Instant expiration, String retour) {
        var params = SessionCreateParams.builder()
                .setMode(SessionCreateParams.Mode.PAYMENT)
                // Par carte seulement : la réponse est immédiate, contrairement à un prélèvement.
                .addAllowedPaymentMethodType(SessionCreateParams.AllowedPaymentMethodType.CARD)
                .setLocale(SessionCreateParams.Locale.FR)
                .setClientReferenceId(reservation.toString())
                .setCustomerEmail(email)
                .setExpiresAt(expiration.getEpochSecond())
                .setSuccessUrl(retour)
                .setCancelUrl(retour);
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
            return new Page(session.getId(), session.getUrl());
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
