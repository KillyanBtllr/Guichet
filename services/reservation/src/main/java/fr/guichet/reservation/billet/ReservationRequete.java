package fr.guichet.reservation.billet;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ReservationRequete(
        @NotNull UUID seanceId,
        @NotBlank @Size(max = 120) String nom,
        @NotBlank @Email @Size(max = 200) String email,
        @NotEmpty @Size(max = 6, message = "6 places au maximum") List<@Valid @NotNull PlaceDemandee> places) {

    public record PlaceDemandee(@NotNull @Min(1) Integer rang, @NotNull @Min(1) Integer numero,
            @NotNull UUID tarifId) {

        Position position() {
            return new Position(rang, numero);
        }
    }

    public record Annulation(@NotBlank String email) {
    }
}
