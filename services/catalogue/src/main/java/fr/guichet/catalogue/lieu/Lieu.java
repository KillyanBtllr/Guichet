package fr.guichet.catalogue.lieu;

import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "lieu")
public class Lieu {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private String nom;
    private String adresse;
    private String codePostal;
    private String ville;
    private int capacite;
    private int rangs;
    private int placesParRang;

    protected Lieu() {
    }

    Lieu(LieuRequete r) {
        this.nom = r.nom();
        this.adresse = r.adresse();
        this.codePostal = r.codePostal();
        this.ville = r.ville();
        this.capacite = r.capacite();
        this.rangs = r.rangs();
        this.placesParRang = r.placesParRang();
    }

    public UUID getId() { return id; }
    public String getNom() { return nom; }
    public String getAdresse() { return adresse; }
    public String getCodePostal() { return codePostal; }
    public String getVille() { return ville; }
    public int getCapacite() { return capacite; }
    public int getRangs() { return rangs; }
    public int getPlacesParRang() { return placesParRang; }
}
