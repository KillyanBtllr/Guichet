package fr.guichet.reservation.paiement;

public class PaiementIndisponibleException extends RuntimeException {

    PaiementIndisponibleException(Throwable cause) {
        super("Le paiement ne répond pas, réessayez dans quelques instants", cause);
    }
}
