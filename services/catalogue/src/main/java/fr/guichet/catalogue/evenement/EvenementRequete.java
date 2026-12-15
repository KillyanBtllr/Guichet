package fr.guichet.catalogue.evenement;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record EvenementRequete(
        @NotBlank @Size(max = 160) String titre,
        @NotBlank @Size(max = 160) String artiste,
        @NotBlank @Size(max = 240) String accroche,
        @NotBlank @Size(max = 5000) String description,
        @NotNull Genre genre,
        @NotNull Statut statut,
        @NotNull @Min(1) @Max(1440) Integer dureeMinutes,
        Boolean aLaUne) {

    /** Absent du JSON : l'événement n'est pas mis à la une. */
    public EvenementRequete {
        aLaUne = aLaUne != null && aLaUne;
    }
}
