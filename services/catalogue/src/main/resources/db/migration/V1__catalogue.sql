create table lieu (
    id          uuid primary key default gen_random_uuid(),
    nom         varchar(120) not null,
    adresse     varchar(200) not null,
    code_postal varchar(5)   not null,
    ville       varchar(80)  not null,
    capacite    integer      not null check (capacite > 0),
    unique (nom, ville)
);

create table evenement (
    id            uuid primary key default gen_random_uuid(),
    slug          varchar(180) not null unique,
    titre         varchar(160) not null,
    artiste       varchar(160) not null,
    accroche      varchar(240) not null,
    description   text         not null,
    genre         varchar(20)  not null,
    statut        varchar(20)  not null,
    duree_minutes integer      not null check (duree_minutes > 0),
    a_la_une      boolean      not null default false,
    cree_le       timestamptz  not null default now(),
    modifie_le    timestamptz  not null default now(),
    recherche     text generated always as (
        translate(lower(titre || ' ' || artiste), 'àâäáãéèêëíîïóôöõúùûüçñ', 'aaaaaeeeeiiioooouuuucn')
    ) stored
);

create table seance (
    id           uuid primary key default gen_random_uuid(),
    evenement_id uuid        not null references evenement (id) on delete cascade,
    lieu_id      uuid        not null references lieu (id),
    debut        timestamptz not null
);

create index seance_evenement_debut on seance (evenement_id, debut);
create index seance_debut on seance (debut);
create index seance_lieu on seance (lieu_id);

create table tarif (
    id            uuid primary key default gen_random_uuid(),
    seance_id     uuid        not null references seance (id) on delete cascade,
    libelle       varchar(60) not null,
    prix_centimes integer     not null check (prix_centimes >= 0),
    unique (seance_id, libelle)
);
