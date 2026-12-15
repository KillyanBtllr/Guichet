package fr.guichet.reservation.catalogue;

public class CatalogueIndisponibleException extends RuntimeException {

    CatalogueIndisponibleException(Throwable cause) {
        super("Le catalogue ne répond pas, réessayez dans quelques instants", cause);
    }
}
