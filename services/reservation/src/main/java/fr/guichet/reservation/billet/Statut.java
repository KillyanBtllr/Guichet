package fr.guichet.reservation.billet;

public enum Statut {
    /** Les places sont bloquées, le paiement en ligne n'est pas encore fait. */
    EN_ATTENTE,
    CONFIRMEE,
    ANNULEE
}
