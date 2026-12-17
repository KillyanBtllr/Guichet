import logging
from smtplib import SMTPException

from fastapi import FastAPI, HTTPException, Response
from prometheus_client import CONTENT_TYPE_LATEST, Counter, generate_latest

from . import messagerie
from .courriel import Demande, Type, composer

journal = logging.getLogger("uvicorn.error")
app = FastAPI(title="Guichet, service de notification")

emails = Counter("guichet_emails", "Emails confiés au serveur de messagerie", ["type", "resultat"])
for type_ in Type:
    # Les séries existent dès le départ, à zéro : sinon Prometheus rate le premier envoi.
    for resultat in ("envoye", "echec"):
        emails.labels(type_, resultat)


@app.post("/api/v1/emails", status_code=204)
def envoyer(demande: Demande) -> None:
    """Met en forme et envoie un email. Sans état : c'est l'appelant qui retente en cas d'échec."""
    message = composer(demande)
    try:
        messagerie.envoyer(message)
    except (OSError, SMTPException) as e:
        emails.labels(demande.type, "echec").inc()
        journal.warning("Email %s refusé : %s", demande.id, type(e).__name__)
        raise HTTPException(503, "Le serveur de messagerie ne répond pas") from e
    emails.labels(demande.type, "envoye").inc()
    journal.info("Email %s envoyé : %s", demande.id, demande.type)


@app.get("/sante")
def sante() -> dict[str, str]:
    return {"statut": "ok"}


@app.get("/metrics", include_in_schema=False)
def metriques() -> Response:
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)
