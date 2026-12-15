package fr.guichet.reservation.billet;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
class Liens {

    private final String site;

    Liens(@Value("${guichet.site.url}") String site) {
        this.site = site.replaceAll("/+$", "");
    }

    String billet(String code) {
        return site + "/reservations/" + code;
    }
}
