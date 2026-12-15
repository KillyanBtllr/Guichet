package fr.guichet.catalogue.evenement;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import fr.guichet.catalogue.lieu.Lieu;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

@Entity
@Table(name = "seance")
public class Seance {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "evenement_id")
    private Evenement evenement;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "lieu_id")
    private Lieu lieu;

    private Instant debut;

    @OneToMany(mappedBy = "seance", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("prixCentimes DESC")
    private List<Tarif> tarifs = new ArrayList<>();

    protected Seance() {
    }

    Seance(Evenement evenement, Lieu lieu, Instant debut) {
        this.evenement = evenement;
        this.lieu = lieu;
        this.debut = debut;
    }

    void ajouterTarif(SeanceRequete.TarifRequete t) {
        tarifs.add(new Tarif(this, t.libelle(), t.prixCentimes(), t.rangDebut(), t.rangFin()));
    }

    public UUID getId() { return id; }
    public Evenement getEvenement() { return evenement; }
    public Lieu getLieu() { return lieu; }
    public Instant getDebut() { return debut; }
    public List<Tarif> getTarifs() { return tarifs; }
}
