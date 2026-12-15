package fr.guichet.reservation.billet;

import java.util.List;

public record Disponibilite(List<Position> placesPrises, boolean paiementEnLigne) {
}
