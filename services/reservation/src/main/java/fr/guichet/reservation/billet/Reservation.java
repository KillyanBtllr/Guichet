package fr.guichet.reservation.billet;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import fr.guichet.reservation.catalogue.SeanceCatalogue;
import fr.guichet.reservation.paiement.PaiementStripe;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

@Entity
@Table(name = "reservation")
class Reservation {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private String code;

    @Enumerated(EnumType.STRING)
    private Statut statut = Statut.CONFIRMEE;

    private UUID seanceId;
    private String nom;
    private String email;
    private String titre;
    private String artiste;
    private String lieu;
    private String adresse;
    private Instant debut;
    private Instant creeLe;
    private Instant expireLe;
    private String sessionStripe;
    private String paiementUrl;
    private String paiementSecret;
    private String paiementStripe;
    private Instant payeeLe;

    @OneToMany(mappedBy = "reservation", cascade = CascadeType.ALL)
    @OrderBy("rang, numero")
    private List<Place> places = new ArrayList<>();

    protected Reservation() {
    }

    Reservation(String code, SeanceCatalogue seance, String nom, String email, Instant creeLe) {
        this.code = code;
        this.seanceId = seance.id();
        this.nom = nom;
        this.email = email;
        this.titre = seance.evenement().titre();
        this.artiste = seance.evenement().artiste();
        this.lieu = seance.lieu().nom();
        this.adresse = "%s, %s %s".formatted(seance.lieu().adresse(), seance.lieu().codePostal(),
                seance.lieu().ville());
        this.debut = seance.debut();
        this.creeLe = creeLe;
    }

    void ajouter(Position position, SeanceCatalogue.Tarif tarif) {
        places.add(new Place(this, seanceId, position, tarif));
    }

    void attendrePaiement(Instant expiration) {
        statut = Statut.EN_ATTENTE;
        expireLe = expiration;
    }

    void ouvrirPaiement(PaiementStripe.Page page) {
        sessionStripe = page.session();
        paiementUrl = page.url();
        paiementSecret = page.secret();
    }

    void payer(String paiement, Instant maintenant) {
        statut = Statut.CONFIRMEE;
        paiementStripe = paiement;
        payeeLe = maintenant;
    }

    void annuler() {
        statut = Statut.ANNULEE;
        places.forEach(Place::liberer);
    }

    boolean enAttente() {
        return statut == Statut.EN_ATTENTE;
    }

    int totalCentimes() {
        return places.stream().mapToInt(Place::getPrixCentimes).sum();
    }

    UUID getId() { return id; }
    String getCode() { return code; }
    Statut getStatut() { return statut; }
    UUID getSeanceId() { return seanceId; }
    String getNom() { return nom; }
    String getEmail() { return email; }
    String getTitre() { return titre; }
    String getArtiste() { return artiste; }
    String getLieu() { return lieu; }
    String getAdresse() { return adresse; }
    Instant getDebut() { return debut; }
    Instant getCreeLe() { return creeLe; }
    Instant getExpireLe() { return expireLe; }
    String getSessionStripe() { return sessionStripe; }
    String getPaiementUrl() { return paiementUrl; }
    String getPaiementSecret() { return paiementSecret; }
    String getPaiementStripe() { return paiementStripe; }
    Instant getPayeeLe() { return payeeLe; }
    List<Place> getPlaces() { return places; }
}
