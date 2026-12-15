-- Plans de salle et zones de prix du catalogue de démonstration.
update lieu l set rangs = v.rangs, places_par_rang = v.places
from (values
    ('La Verrière', 12, 14),
    ('Théâtre des Deux Rives', 11, 12),
    ('Le Grand Dépôt', 14, 14),
    ('Salle Orphée', 10, 12),
    ('Opéra du Levant', 14, 14),
    ('Le Petit Tréteau', 7, 10)
) as v (nom, rangs, places)
where l.nom = v.nom;

update tarif t set rang_debut = v.debut, rang_fin = v.fin
from (values
    ('CONCERT', 'Plein tarif', null, 8), ('CONCERT', 'Moins de 26 ans', null, 8), ('CONCERT', 'Balcon assis', 9, null),
    ('THEATRE', 'Carré d''or', null, 3), ('THEATRE', 'Plein tarif', 4, null), ('THEATRE', 'Moins de 26 ans', 4, null),
    ('OPERA', 'Orchestre', null, 6), ('OPERA', 'Premier balcon', 7, 10), ('OPERA', 'Amphithéâtre', 11, null)
) as v (genre, libelle, debut, fin), seance s, evenement e
where s.id = t.seance_id and e.id = s.evenement_id and e.genre = v.genre and t.libelle = v.libelle;
