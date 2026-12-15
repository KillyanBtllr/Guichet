-- Artistes, spectacles et salles entièrement fictifs.
insert into lieu (nom, adresse, code_postal, ville, capacite) values
    ('La Verrière', '14 quai des Filatures', '59000', 'Lille', 1800),
    ('Théâtre des Deux Rives', '3 place du Passeur', '69002', 'Lyon', 620),
    ('Le Grand Dépôt', '88 rue des Aiguilleurs', '75019', 'Paris', 3200),
    ('Salle Orphée', '21 boulevard du Cadran', '75009', 'Paris', 940),
    ('Opéra du Levant', '1 esplanade des Voiles', '13002', 'Marseille', 1450),
    ('Le Petit Tréteau', '7 rue de la Cale', '44000', 'Nantes', 180);

insert into evenement (slug, titre, artiste, accroche, description, genre, statut, duree_minutes, a_la_une) values
    ('maree-haute', 'Marée haute', 'Nour Kadiri', 'Cinq musiciens, deux batteries et un disque enregistré face à la mer.',
     'Nour Kadiri revient avec son troisième album, écrit pendant un hiver passé à Roscoff. Sur scène, les morceaux s''étirent, les deux batteries se répondent et la voix passe du murmure au cri. Concert debout, avec quelques places assises en balcon.', 'CONCERT', 'PUBLIE', 110, true),
    ('les-heures-pales', 'Les Heures pâles', 'Compagnie du Contrejour', 'Une nuit de garde, trois infirmières, et un patient qui refuse de dormir.',
     'Dans un service presque vide, trois soignantes se relaient auprès d''un ancien comédien qui leur fait rejouer ses rôles. Une pièce drôle et tendue sur ce qu''on se raconte pour tenir jusqu''au matin.', 'THEATRE', 'PUBLIE', 95, true),
    ('gravite', 'Gravité', 'Ballet Ostinato', 'Douze danseurs sur un plateau incliné à vingt degrés.',
     'Le sol penche, et tout le reste suit. La chorégraphe Inès Valmont construit un spectacle où chaque appui est une négociation. Musique électronique jouée en direct depuis la fosse.', 'DANSE', 'PUBLIE', 70, true),
    ('la-dame-de-sel', 'La Dame de sel', 'Opéra du Levant', 'Un opéra en trois actes, chanté en français et surtitré.',
     'Une gardienne de phare attend un navire qui n''existe peut-être pas. Création en trois actes pour orchestre, chœur et six solistes. Une présentation de l''œuvre a lieu 45 minutes avant chaque représentation.', 'OPERA', 'PUBLIE', 165, true),
    ('je-vous-rappelle', 'Je vous rappelle', 'Samir Delorme', 'Dix ans de standard téléphonique racontés par celui qui décrochait.',
     'Samir Delorme a travaillé dix ans au service client d''un fabricant de chaudières. Il a tout noté. Un seul en scène sur la politesse, la musique d''attente et les gens qui appellent juste pour parler.', 'HUMOUR', 'PUBLIE', 75, false),
    ('loup-y-es-tu', 'Loup, y es-tu ?', 'Théâtre de la Lanterne', 'Un théâtre d''ombres dès 4 ans, où le loup a peur du noir.',
     'Le loup de la forêt a un secret : il dort avec une veilleuse. Marionnettes, ombres projetées et chansons jouées à l''accordéon. À la fin, les enfants peuvent manipuler les silhouettes.', 'JEUNE_PUBLIC', 'PUBLIE', 45, false),
    ('minuit-periph', 'Minuit périph', 'Vasco & les Néons', 'De la synthwave pour rouler sans destination.',
     'Trois synthétiseurs, une basse et aucun ordinateur sur scène. Vasco & les Néons jouent leur nouvel album en entier, puis les anciens morceaux que le public réclame.', 'CONCERT', 'PUBLIE', 100, false),
    ('le-banquet-des-menteurs', 'Le Banquet des menteurs', 'Collectif Sept Portes', 'Sept convives, un testament, et personne ne dit la vérité.',
     'Une famille se réunit pour lire un testament. Chaque soir, le public vote à l''entracte et décide à qui revient l''héritage. Trois fins différentes ont été écrites.', 'THEATRE', 'PUBLIE', 130, false),
    ('quatuor-borealis', 'Cordes à vide', 'Quatuor Boréalis', 'Un quatuor à cordes joué dans le noir complet.',
     'Le quatuor joue par cœur, sans partition et sans lumière. Le programme est dévoilé à la sortie. L''entrée en salle n''est plus possible après le début du concert.', 'CONCERT', 'PUBLIE', 80, false),
    ('corps-a-cordes', 'Corps à cordes', 'Lina Ferreira', 'Un solo suspendu à quatre mètres du sol.',
     'Lina Ferreira danse avec trente mètres de corde de chanvre. Entre danse et cirque, un solo lent et précis sur la patience et le lâcher-prise.', 'DANSE', 'PUBLIE', 55, false),
    ('tout-va-tres-bien', 'Tout va très bien', 'Agathe Morin', 'Une femme très calme explique pourquoi elle ne l''est pas.',
     'Agathe Morin a lu quarante-deux livres de développement personnel et en a tiré une conclusion : il faut arrêter. Un spectacle sur le yoga, les réunions et les belles-mères.', 'HUMOUR', 'PUBLIE', 70, false),
    ('la-baleine-au-grenier', 'La Baleine au grenier', 'Compagnie Pois Chiche', 'Une baleine de douze mètres en papier, dès 6 ans.',
     'En rangeant le grenier de sa grand-mère, Suzie trouve une baleine. Reste à la faire sortir. Une histoire construite à vue avec du papier, de la ficelle et beaucoup d''air.', 'JEUNE_PUBLIC', 'PUBLIE', 60, false),
    ('orfeo-souterrain', 'Orfeo souterrain', 'Ensemble Rameau noir', 'Le mythe d''Orphée dans une station de métro abandonnée.',
     'Huit chanteurs et un petit ensemble baroque rejouent la descente aux enfers entre deux quais. La mise en scène place le public des deux côtés de la voie.', 'OPERA', 'PUBLIE', 120, false),
    ('brouillon-saison-prochaine', 'Saison prochaine', 'À confirmer', 'Programmation en préparation.',
     'Événement en brouillon, invisible du public.', 'THEATRE', 'BROUILLON', 90, false);

-- Les dates partent du jour de chargement : le catalogue de démonstration est toujours à venir.
insert into seance (evenement_id, lieu_id, debut)
select e.id, l.id, (current_date + v.jours + v.heure) at time zone 'Europe/Paris'
from (values
    ('maree-haute', 'Le Grand Dépôt', 9, time '20:30'),
    ('maree-haute', 'La Verrière', 16, time '20:00'),
    ('maree-haute', 'Opéra du Levant', 30, time '20:30'),
    ('les-heures-pales', 'Théâtre des Deux Rives', 4, time '20:00'),
    ('les-heures-pales', 'Théâtre des Deux Rives', 5, time '20:00'),
    ('les-heures-pales', 'Théâtre des Deux Rives', 6, time '16:00'),
    ('les-heures-pales', 'Salle Orphée', 25, time '20:30'),
    ('gravite', 'La Verrière', 12, time '20:00'),
    ('gravite', 'Opéra du Levant', 21, time '20:00'),
    ('la-dame-de-sel', 'Opéra du Levant', 18, time '19:30'),
    ('la-dame-de-sel', 'Opéra du Levant', 20, time '19:30'),
    ('la-dame-de-sel', 'Opéra du Levant', 24, time '15:00'),
    ('je-vous-rappelle', 'Le Petit Tréteau', 3, time '21:00'),
    ('je-vous-rappelle', 'Salle Orphée', 14, time '19:00'),
    ('loup-y-es-tu', 'Le Petit Tréteau', 7, time '10:30'),
    ('loup-y-es-tu', 'Le Petit Tréteau', 7, time '15:00'),
    ('loup-y-es-tu', 'Théâtre des Deux Rives', 28, time '15:00'),
    ('minuit-periph', 'Le Grand Dépôt', 22, time '21:00'),
    ('le-banquet-des-menteurs', 'Salle Orphée', 10, time '20:30'),
    ('le-banquet-des-menteurs', 'Salle Orphée', 11, time '20:30'),
    ('le-banquet-des-menteurs', 'Théâtre des Deux Rives', 35, time '20:00'),
    ('quatuor-borealis', 'Théâtre des Deux Rives', 13, time '20:30'),
    ('corps-a-cordes', 'Le Petit Tréteau', 26, time '20:30'),
    ('tout-va-tres-bien', 'Salle Orphée', 8, time '19:00'),
    ('tout-va-tres-bien', 'La Verrière', 33, time '20:30'),
    ('la-baleine-au-grenier', 'La Verrière', 19, time '14:30'),
    ('la-baleine-au-grenier', 'Salle Orphée', 40, time '11:00'),
    ('orfeo-souterrain', 'Le Grand Dépôt', 45, time '20:00')
) as v (evenement, lieu, jours, heure)
join evenement e on e.slug = v.evenement
join lieu l on l.nom = v.lieu;

insert into tarif (seance_id, libelle, prix_centimes)
select s.id, v.libelle, v.prix
from (values
    ('CONCERT', 'Balcon assis', 4800), ('CONCERT', 'Plein tarif', 3600), ('CONCERT', 'Moins de 26 ans', 2400),
    ('THEATRE', 'Carré d''or', 4200), ('THEATRE', 'Plein tarif', 2800), ('THEATRE', 'Moins de 26 ans', 1400),
    ('DANSE', 'Plein tarif', 3200), ('DANSE', 'Moins de 26 ans', 1600),
    ('HUMOUR', 'Plein tarif', 2600), ('HUMOUR', 'Moins de 26 ans', 1800),
    ('OPERA', 'Orchestre', 9500), ('OPERA', 'Premier balcon', 6200), ('OPERA', 'Amphithéâtre', 2200),
    ('JEUNE_PUBLIC', 'Adulte', 1400), ('JEUNE_PUBLIC', 'Enfant', 900)
) as v (genre, libelle, prix)
join evenement e on e.genre = v.genre
join seance s on s.evenement_id = e.id;
