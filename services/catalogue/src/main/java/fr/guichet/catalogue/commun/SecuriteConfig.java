package fr.guichet.catalogue.commun;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class SecuriteConfig {

    @Bean
    FilterRegistrationBean<CleApiFiltre> cleApi(@Value("${guichet.admin.cle-api}") String cle) {
        var filtre = new FilterRegistrationBean<>(new CleApiFiltre(cle));
        filtre.addUrlPatterns("/api/v1/admin/*");
        return filtre;
    }
}
