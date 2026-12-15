package fr.guichet.reservation.commun;

import java.util.List;

import fr.guichet.reservation.billet.PlacesPrisesException;
import fr.guichet.reservation.catalogue.CatalogueIndisponibleException;
import fr.guichet.reservation.paiement.PaiementIndisponibleException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Toutes les erreurs sortent au format standard « problem+json » (RFC 9457). */
@RestControllerAdvice
class GestionErreurs extends ResponseEntityExceptionHandler {

    record ChampInvalide(String champ, String message) {
    }

    @ExceptionHandler(IntrouvableException.class)
    ProblemDetail introuvable(IntrouvableException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(RegleException.class)
    ProblemDetail regle(RegleException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_CONTENT, e.getMessage());
    }

    /** {@code places} : les places demandées qui viennent d'être prises. */
    @ExceptionHandler(PlacesPrisesException.class)
    ProblemDetail placesPrises(PlacesPrisesException e) {
        var probleme = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, e.getMessage());
        probleme.setProperty("places", e.getPlaces());
        return probleme;
    }

    @ExceptionHandler({CatalogueIndisponibleException.class, PaiementIndisponibleException.class})
    ProblemDetail serviceIndisponible(RuntimeException e) {
        logger.error("Service injoignable", e);
        return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, e.getMessage());
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException e,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<ChampInvalide> champs = e.getBindingResult().getFieldErrors().stream()
                .map(f -> new ChampInvalide(f.getField(), f.getDefaultMessage()))
                .toList();
        var probleme = ProblemDetail.forStatusAndDetail(status, "Certains champs sont invalides");
        probleme.setProperty("champs", champs);
        return handleExceptionInternal(e, probleme, headers, status, request);
    }
}
