package fr.guichet.reservation.billet;

/** Un fauteuil dans la salle. Le rang 1 est le plus près de la scène, affiché « A ». */
public record Position(int rang, int numero) {

    @Override
    public String toString() {
        return "" + (char) ('A' + rang - 1) + numero;
    }
}
