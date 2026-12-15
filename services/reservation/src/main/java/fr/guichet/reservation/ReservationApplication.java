package fr.guichet.reservation;

import java.time.Clock;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
public class ReservationApplication {

    public static void main(String[] args) {
        SpringApplication.run(ReservationApplication.class, args);
    }

    @Bean
    Clock horloge() {
        return Clock.systemUTC();
    }

    /** Coupé dans les tests, qui déclenchent eux-mêmes les tâches de fond. */
    @Configuration
    @EnableScheduling
    @ConditionalOnProperty(name = "guichet.taches-de-fond", matchIfMissing = true)
    static class TachesDeFond {
    }
}
