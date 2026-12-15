-- Le titre, le lieu, la date et les prix sont recopiés du catalogue au moment de la réservation :
-- un billet déjà émis ne change pas si le catalogue est modifié ensuite.
create table reservation (
    id              uuid primary key default gen_random_uuid(),
    code            varchar(10)  not null unique,
    statut          varchar(12)  not null check (statut in ('EN_ATTENTE', 'CONFIRMEE', 'ANNULEE')),
    seance_id       uuid         not null,
    nom             varchar(120) not null,
    email           varchar(200) not null,
    titre           varchar(160) not null,
    artiste         varchar(160) not null,
    lieu            varchar(120) not null,
    adresse         varchar(300) not null,
    debut           timestamptz  not null,
    cree_le         timestamptz  not null,
    -- Paiement en ligne. Vide quand la réservation se règle sur place.
    expire_le       timestamptz,
    session_stripe  varchar(255),
    paiement_url    text,
    paiement_stripe varchar(255),
    payee_le        timestamptz
);

create index reservation_en_attente on reservation (cree_le) where statut = 'EN_ATTENTE';

create table place (
    id             uuid primary key default gen_random_uuid(),
    reservation_id uuid        not null references reservation (id) on delete cascade,
    seance_id      uuid        not null,
    rang           integer     not null check (rang >= 1),
    numero         integer     not null check (numero >= 1),
    tarif          varchar(60) not null,
    prix_centimes  integer     not null check (prix_centimes >= 0),
    active         boolean     not null
);

create index place_reservation on place (reservation_id);

-- La garantie centrale du service : une place ne peut être vendue qu'une fois, même si deux personnes
-- valident au même instant. Une annulation passe « active » à faux et libère la place.
create unique index place_vendue_une_fois on place (seance_id, rang, numero) where active;

-- Emails à envoyer, inscrits dans la même transaction que le changement qu'ils annoncent : aucun
-- n'est perdu si le service de notification est en panne, aucun ne part pour une opération annulée.
create table notification (
    id             uuid primary key default gen_random_uuid(),
    reservation_id uuid        not null references reservation (id) on delete cascade,
    type           varchar(12) not null check (type in ('CONFIRMATION', 'RAPPEL', 'ANNULATION')),
    prevue_le      timestamptz not null,
    envoyee_le     timestamptz,
    essais         integer     not null default 0,
    unique (reservation_id, type)
);

create index notification_a_envoyer on notification (prevue_le) where envoyee_le is null;
