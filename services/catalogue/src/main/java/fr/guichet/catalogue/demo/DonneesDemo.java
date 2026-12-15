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
        if (jdbc.sql("select exists (select 1 from evenement)").query(Boolean.class).single()) {
            return;
        }
        var script = new ResourceDatabasePopulator(new ClassPathResource("demo/catalogue.sql"));
        script.setSqlScriptEncoding("UTF-8");
        script.execute(source);
        log.info("Catalogue de démonstration chargé");
    }
}
