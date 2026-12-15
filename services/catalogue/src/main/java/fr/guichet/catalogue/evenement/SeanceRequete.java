package fr.guichet.catalogue.evenement;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SeanceRequete(
        @NotNull UUID lieuId,
        @NotNull @Future Instant debut,
        @NotEmpty List<@Valid @NotNull TarifRequete> tarifs) {

    /** Sans {@code rangDebut} ni {@code rangFin}, le tarif vaut pour toute la salle. */
    public record TarifRequete(
            @NotBlank @Size(max = 60) String libelle,
            @NotNull @Min(0) Integer prixCentimes,
            @Min(1) Integer rangDebut,
            @Min(1) Integer rangFin) {

        @AssertTrue(message = "rangFin doit suivre rangDebut")
        boolean isRangs() {
            return rangDebut == null || rangFin == null || rangDebut <= rangFin;
        }
    }
}
