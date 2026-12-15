package fr.guichet.reservation.commun;

/** La demande est bien formée, mais une règle de réservation s'y oppose. Le message est destiné au public. */
public class RegleException extends RuntimeException {

    public RegleException(String message) {
        super(message);
    }
}
