package fr.guichet.catalogue.lieu;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record LieuRequete(
        @NotBlank @Size(max = 120) String nom,
        @NotBlank @Size(max = 200) String adresse,
        @NotBlank @Pattern(regexp = "\\d{5}", message = "doit contenir 5 chiffres") String codePostal,
        @NotBlank @Size(max = 80) String ville,
        @Min(1) int capacite) {
}
