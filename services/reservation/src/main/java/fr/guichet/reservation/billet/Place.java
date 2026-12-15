package fr.guichet.reservation.billet;

import java.util.UUID;

import fr.guichet.reservation.catalogue.SeanceCatalogue;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "place")
class Place {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reservation_id")
    private Reservation reservation;

    private UUID seanceId;
    private int rang;
    private int numero;
    private String tarif;
    private int prixCentimes;
    private boolean active = true;

    protected Place() {
    }

    Place(Reservation reservation, UUID seanceId, Position position, SeanceCatalogue.Tarif tarif) {
        this.reservation = reservation;
        this.seanceId = seanceId;
        this.rang = position.rang();
        this.numero = position.numero();
        this.tarif = tarif.libelle();
        this.prixCentimes = tarif.prixCentimes();
    }

    void liberer() {
        active = false;
    }

    int getRang() { return rang; }
    int getNumero() { return numero; }
    String getTarif() { return tarif; }
    int getPrixCentimes() { return prixCentimes; }
}
