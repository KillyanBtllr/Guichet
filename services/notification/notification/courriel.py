"""Mise en forme des emails, en texte et en HTML."""

import os
from datetime import datetime
from email.message import EmailMessage
from enum import StrEnum
from io import BytesIO
from uuid import UUID
from zoneinfo import ZoneInfo

import segno
from jinja2 import Environment, PackageLoader, StrictUndefined, select_autoescape
from pydantic import AwareDatetime, BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

PARIS = ZoneInfo("Europe/Paris")
JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre",
        "novembre", "décembre"]


class Type(StrEnum):
    CONFIRMATION = "CONFIRMATION"
    RAPPEL = "RAPPEL"
    ANNULATION = "ANNULATION"


class Modele(BaseModel):
    """Les champs JSON sont en camelCase, comme dans les autres services."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Place(Modele):
    rang: int
    numero: int
    tarif: str
    prix_centimes: int


class Billet(Modele):
    code: str
    nom: str
    titre: str
    artiste: str
    lieu: str
    adresse: str
    debut: AwareDatetime
    payee: bool
    total_centimes: int
    places: list[Place]


class Demande(Modele):
    id: UUID
    type: Type
    email: str
    lien: str
    billet: Billet


def date_longue(instant: datetime) -> str:
    d = instant.astimezone(PARIS)
    return f"{JOURS[d.weekday()]} {d.day} {MOIS[d.month - 1]}, {d:%H} h {d:%M}"


def prix(centimes: int) -> str:
    if centimes == 0:
        return "gratuit"
    euros, reste = divmod(centimes, 100)
    return f"{euros},{reste:02} €" if reste else f"{euros} €"


def nom_place(place: Place) -> str:
    return f"{chr(64 + place.rang)}{place.numero}"


def textes(type_: Type, billet: Billet) -> dict[str, str]:
    """Objet, titre et phrase d'introduction."""
    n = len(billet.places)
    total = prix(billet.total_centimes)
    places = f"vos {n} places" if n > 1 else "votre place"
    match type_:
        case Type.CONFIRMATION:
            if billet.total_centimes == 0:
                reglement = "Rien n'est à régler."
            elif billet.payee:
                reglement = f"{total} ont été payés par carte."
            else:
                reglement = f"{total} sont à régler sur place, le soir du spectacle."
            return {
                "objet": f"Votre billet pour {billet.titre}",
                "titre": "C'est réservé",
                "intro": f"Voici {places}. {reglement} À l'entrée, présentez le QR code ou donnez le code.",
            }
        case Type.RAPPEL:
            return {
                "objet": f"C'est bientôt : {billet.titre}, {date_longue(billet.debut)}",
                "titre": "C'est bientôt",
                "intro": f"Nous vous attendons {date_longue(billet.debut)}, {billet.lieu}. "
                         "Pensez à votre QR code ou à votre code de réservation.",
            }
        case Type.ANNULATION:
            suite = (f"{total} vous sont remboursés sur la carte utilisée, sous 5 à 10 jours ouvrés."
                     if billet.payee else "Rien n'est à régler.")
            return {
                "objet": f"Réservation annulée : {billet.titre}",
                "titre": "Réservation annulée",
                "intro": f"Votre réservation est annulée et {places} remises en vente. {suite}"
                         if n > 1 else f"Votre réservation est annulée et {places} remise en vente. {suite}",
            }


def qr_code(code: str) -> bytes:
    """Image PNG. Sans « micro », que les téléphones ne savent pas lire."""
    image = BytesIO()
    segno.make(code, error="m", micro=False).save(image, kind="png", scale=8, border=4)
    return image.getvalue()


modeles = Environment(
    loader=PackageLoader("notification", "modeles"),
    autoescape=select_autoescape(["html"]),
    undefined=StrictUndefined,
    trim_blocks=True,
    lstrip_blocks=True,
)
modeles.filters |= {"prix": prix, "date_longue": date_longue, "nom_place": nom_place}


def composer(demande: Demande) -> EmailMessage:
    contexte = {
        **textes(demande.type, demande.billet),
        "billet": demande.billet,
        "lien": demande.lien,
        "annulee": demande.type is Type.ANNULATION,
    }
    message = EmailMessage()
    message["From"] = os.getenv("EXPEDITEUR", "Guichet <billets@guichet.test>")
    message["To"] = demande.email
    message["Subject"] = contexte["objet"]
    # Stable d'un essai à l'autre : une messagerie sait reconnaître un doublon.
    message["Message-ID"] = f"<{demande.id}@guichet>"
    message.set_content(modeles.get_template("email.txt").render(contexte))
    message.add_alternative(modeles.get_template("email.html").render(contexte), subtype="html")
    if not contexte["annulee"]:
        # Jointe au message : les messageries bloquent souvent les images à télécharger.
        message.get_body(("html",)).add_related(
            qr_code(demande.billet.code), "image", "png", cid="<qr-code>", filename="qr-code.png", disposition="inline")
    return message
