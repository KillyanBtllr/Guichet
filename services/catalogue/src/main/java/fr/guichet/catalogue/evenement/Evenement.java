package fr.guichet.catalogue.evenement;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "evenement")
public class Evenement {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private String slug;
    private String titre;
    private String artiste;
    private String accroche;
    private String description;

    @Enumerated(EnumType.STRING)
    private Genre genre;

    @Enumerated(EnumType.STRING)
    private Statut statut;

    private int dureeMinutes;
    private boolean aLaUne;

    /** Colonne générée par PostgreSQL : titre et artiste en minuscules, sans accents. */
    @Column(insertable = false, updatable = false)
    private String recherche;

    @Column(updatable = false)
    private Instant creeLe;
    private Instant modifieLe;

    protected Evenement() {
    }

    Evenement(String slug, EvenementRequete requete, Instant maintenant) {
        this.slug = slug;
        this.creeLe = maintenant;
        modifier(requete, maintenant);
    }

    /** Le slug ne change jamais : il sert d'adresse publique. */
    final void modifier(EvenementRequete requete, Instant maintenant) {
        this.titre = requete.titre();
        this.artiste = requete.artiste();
        this.accroche = requete.accroche();
        this.description = requete.description();
        this.genre = requete.genre();
        this.statut = requete.statut();
        this.dureeMinutes = requete.dureeMinutes();
        this.aLaUne = requete.aLaUne();
        this.modifieLe = maintenant;
    }

    public UUID getId() { return id; }
    public String getSlug() { return slug; }
    public String getTitre() { return titre; }
    public String getArtiste() { return artiste; }
    public String getAccroche() { return accroche; }
    public String getDescription() { return description; }
    public Genre getGenre() { return genre; }
    public Statut getStatut() { return statut; }
    public int getDureeMinutes() { return dureeMinutes; }
    public boolean isALaUne() { return aLaUne; }
}
