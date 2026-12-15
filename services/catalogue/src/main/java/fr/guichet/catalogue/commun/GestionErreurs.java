package fr.guichet.catalogue.commun;

import java.util.List;

import org.springframework.dao.DataIntegrityViolationException;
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

    /** Doublon (même lieu dans la même ville, même tarif deux fois sur une séance...). */
    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail conflit(DataIntegrityViolationException e) {
        logger.warn("Contrainte de base de données violée", e);
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                "Cette donnée existe déjà ou est encore utilisée");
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
