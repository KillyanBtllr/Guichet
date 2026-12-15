import logging
from smtplib import SMTPException

from fastapi import FastAPI, HTTPException

from . import messagerie
from .courriel import Demande, composer

journal = logging.getLogger("uvicorn.error")
app = FastAPI(title="Guichet, service de notification")


@app.post("/api/v1/emails", status_code=204)
def envoyer(demande: Demande) -> None:
    """Met en forme et envoie un email. Sans état : c'est l'appelant qui retente en cas d'échec."""
    message = composer(demande)
    try:
        messagerie.envoyer(message)
    except (OSError, SMTPException) as e:
        journal.warning("Email %s refusé : %s", demande.id, type(e).__name__)
        raise HTTPException(503, "Le serveur de messagerie ne répond pas") from e
    journal.info("Email %s envoyé : %s", demande.id, demande.type)


@app.get("/sante")
def sante() -> dict[str, str]:
    return {"statut": "ok"}
