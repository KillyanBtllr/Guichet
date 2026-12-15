package fr.guichet.reservation.billet;

import java.util.List;
import java.util.stream.Collectors;

public class PlacesPrisesException extends RuntimeException {

    private final List<Position> places;

    PlacesPrisesException(List<Position> places) {
        super((places.size() > 1 ? "Ces places viennent d'être prises : " : "Cette place vient d'être prise : ")
                + places.stream().map(Position::toString).collect(Collectors.joining(", ")));
        this.places = places;
    }

    public List<Position> getPlaces() {
        return places;
    }
}
