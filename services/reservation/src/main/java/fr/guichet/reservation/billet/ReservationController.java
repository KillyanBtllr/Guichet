package fr.guichet.reservation.billet;

import java.util.UUID;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
class ReservationController {

    private final ReservationService reservations;

    ReservationController(ReservationService reservations) {
        this.reservations = reservations;
    }

    @GetMapping("/seances/{id}/disponibilite")
    Disponibilite disponibilite(@PathVariable UUID id) {
        return reservations.disponibilite(id);
    }

    @PostMapping("/reservations")
    @ResponseStatus(HttpStatus.CREATED)
    Billet reserver(@Valid @RequestBody ReservationRequete requete) {
        return reservations.reserver(requete);
    }

    @GetMapping("/reservations/{code}")
    Billet billet(@PathVariable String code) {
        return reservations.billet(code);
    }

    @PostMapping("/reservations/{code}/annulation")
    Billet annuler(@PathVariable String code, @Valid @RequestBody ReservationRequete.Annulation annulation) {
        return reservations.annuler(code, annulation.email());
    }
}
