package fr.guichet.catalogue.lieu;

import java.util.List;

import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class LieuController {

    private final LieuRepository lieux;

    LieuController(LieuRepository lieux) {
        this.lieux = lieux;
    }

    @GetMapping("/api/v1/lieux")
    List<LieuReponse> lister() {
        return lieux.findAll(Sort.by("ville", "nom")).stream().map(LieuReponse::de).toList();
    }

    @PostMapping("/api/v1/admin/lieux")
    @ResponseStatus(HttpStatus.CREATED)
    LieuReponse creer(@Valid @RequestBody LieuRequete requete) {
        return LieuReponse.de(lieux.save(new Lieu(requete)));
    }
}
