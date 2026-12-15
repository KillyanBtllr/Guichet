package fr.guichet.catalogue.evenement;

import java.util.UUID;

import fr.guichet.catalogue.commun.PageReponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Toutes ces routes exigent la clé d'API (voir CleApiFiltre). */
@RestController
@RequestMapping("/api/v1/admin")
class AdministrationController {

    private final AdministrationService administration;

    AdministrationController(AdministrationService administration) {
        this.administration = administration;
    }

    @GetMapping("/evenements")
    PageReponse<EvenementDetail> lister(
            @RequestParam(defaultValue = "0") @Min(0) @Max(10_000) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int taille) {
        return administration.lister(page, taille);
    }

    @PostMapping("/evenements")
    @ResponseStatus(HttpStatus.CREATED)
    EvenementDetail creer(@Valid @RequestBody EvenementRequete requete) {
        return administration.creer(requete);
    }

    @PutMapping("/evenements/{id}")
    EvenementDetail modifier(@PathVariable UUID id, @Valid @RequestBody EvenementRequete requete) {
        return administration.modifier(id, requete);
    }

    @DeleteMapping("/evenements/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void supprimer(@PathVariable UUID id) {
        administration.supprimer(id);
    }

    @PostMapping("/evenements/{id}/seances")
    @ResponseStatus(HttpStatus.CREATED)
    EvenementDetail ajouterSeance(@PathVariable UUID id, @Valid @RequestBody SeanceRequete requete) {
        return administration.ajouterSeance(id, requete);
    }

    @DeleteMapping("/seances/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void supprimerSeance(@PathVariable UUID id) {
        administration.supprimerSeance(id);
    }
}
