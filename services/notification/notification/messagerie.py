"""Envoi par SMTP. Tout se règle par variables d'environnement."""

import os
import smtplib
import ssl
from email.message import EmailMessage

DELAI_SECONDES = 5


def envoyer(message: EmailMessage) -> None:
    """Rend la main une fois le message accepté par le serveur. Lève OSError ou SMTPException sinon."""
    hote = os.getenv("SMTP_HOTE", "localhost")
    port = int(os.getenv("SMTP_PORT", "1025"))
    chiffrement = os.getenv("SMTP_CHIFFREMENT", "aucun")
    utilisateur = os.getenv("SMTP_UTILISATEUR")

    if chiffrement == "ssl":
        # Sans contexte explicite, smtplib ne vérifie pas le certificat du serveur.
        connexion = smtplib.SMTP_SSL(hote, port, timeout=DELAI_SECONDES, context=ssl.create_default_context())
    else:
        connexion = smtplib.SMTP(hote, port, timeout=DELAI_SECONDES)
    with connexion as serveur:
        if chiffrement == "starttls":
            serveur.starttls(context=ssl.create_default_context())
        if utilisateur:
            serveur.login(utilisateur, os.environ["SMTP_MOT_DE_PASSE"])
        serveur.send_message(message)
