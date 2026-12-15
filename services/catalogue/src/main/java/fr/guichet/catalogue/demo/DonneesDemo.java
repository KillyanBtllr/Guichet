package fr.guichet.catalogue.demo;

import javax.sql.DataSource;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.stereotype.Component;

/** Remplit un catalogue vide avec des événements fictifs (profil « demo » uniquement). */
@Component
@Profile("demo")
class DonneesDemo implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DonneesDemo.class);

    private final JdbcClient jdbc;
    private final DataSource source;

    DonneesDemo(JdbcClient jdbc, DataSource source) {
        this.jdbc = jdbc;
        this.source = source;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (vide("select 1 from evenement")) {
            charger("demo/catalogue.sql");
        }
        // À part : complète aussi les démonstrations chargées avant l'arrivée des plans de salle.
        if (vide("select 1 from tarif where rang_debut is not null or rang_fin is not null")) {
            charger("demo/salles.sql");
        }
    }

    private boolean vide(String requete) {
        return !jdbc.sql("select exists (" + requete + ")").query(Boolean.class).single();
    }

    private void charger(String fichier) {
        var script = new ResourceDatabasePopulator(new ClassPathResource(fichier));
        script.setSqlScriptEncoding("UTF-8");
        script.execute(source);
        log.info("Données de démonstration chargées : {}", fichier);
    }
}
