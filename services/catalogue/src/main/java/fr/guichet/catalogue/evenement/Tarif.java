package fr.guichet.catalogue.evenement;

import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** Prix affiché au catalogue. Les places restantes relèvent du futur service de réservation. */
@Entity
@Table(name = "tarif")
public class Tarif {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "seance_id")
    private Seance seance;

    private String libelle;
    private int prixCentimes;

    protected Tarif() {
    }

    Tarif(Seance seance, String libelle, int prixCentimes) {
        this.seance = seance;
        this.libelle = libelle;
        this.prixCentimes = prixCentimes;
    }

    public UUID getId() { return id; }
    public String getLibelle() { return libelle; }
    public int getPrixCentimes() { return prixCentimes; }
}
