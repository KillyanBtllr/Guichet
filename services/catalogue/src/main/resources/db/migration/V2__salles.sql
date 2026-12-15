-- Plan des places numérotées vendues en ligne : « rangs » rangées de « places_par_rang » fauteuils.
alter table lieu
    add column rangs           integer not null default 10 check (rangs between 1 and 26),
    add column places_par_rang integer not null default 12 check (places_par_rang between 1 and 40);

-- Rangs où s'applique un tarif. Le rang 1 est le plus près de la scène ; une borne vide ne limite rien.
alter table tarif
    add column rang_debut integer check (rang_debut >= 1),
    add column rang_fin   integer check (rang_fin >= 1),
    add constraint tarif_rangs check (rang_fin >= rang_debut);
