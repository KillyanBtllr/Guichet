package fr.guichet.catalogue.evenement;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import fr.guichet.catalogue.commun.PageReponse;
import fr.guichet.catalogue.evenement.CatalogueService.Criteres;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.format.annotation.DateTimeFormat.ISO;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
class CatalogueController {

    private final CatalogueService catalogue;

    CatalogueController(CatalogueService catalogue) {
        this.catalogue = catalogue;
    }

    @GetMapping("/evenements")
    PageReponse<EvenementResume> chercher(
            @RequestParam(required = false) Genre genre,
            @RequestParam(required = false) String ville,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate du,
            @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate au,
            @RequestParam(defaultValue = "false") boolean aLaUne,
            @RequestParam(defaultValue = "0") @Min(0) @Max(10_000) int page,
            @RequestParam(defaultValue = "12") @Min(1) @Max(100) int taille) {
        return catalogue.chercher(new Criteres(genre, ville, q, du, au, aLaUne), page, taille);
    }

    @GetMapping("/evenements/{slug}")
    EvenementDetail parSlug(@PathVariable String slug) {
        return catalogue.parSlug(slug);
    }

    @GetMapping("/seances/{id}")
    SeanceComplete seance(@PathVariable UUID id) {
        return catalogue.seance(id);
    }

    /** Villes ayant au moins une séance à venir, pour alimenter le filtre. */
    @GetMapping("/villes")
    List<String> villes() {
        return catalogue.villes();
    }
}
