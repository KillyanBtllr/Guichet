import smtplib
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient
from prometheus_client import REGISTRY

from notification import messagerie
from notification.api import app

api = TestClient(app)


def demande(type_="CONFIRMATION", **billet):
    return {
        "id": "11111111-1111-1111-1111-111111111111",
        "type": type_,
        "email": "camille@exemple.fr",
        "lien": "http://localhost:3000/reservations/ABCDEFGHJK",
        "billet": {
            "code": "ABCDEFGHJK", "statut": "CONFIRMEE", "payee": True, "nom": "Camille Roy",
            "titre": "Les Heures pâles", "artiste": "Compagnie du Contrejour", "lieu": "Salle Orphée",
            "adresse": "21 boulevard du Cadran, 75009 Paris", "debut": "2026-12-19T19:00:00Z",
            "totalCentimes": 5650,
            "places": [{"rang": 5, "numero": 4, "tarif": "Plein tarif", "prixCentimes": 2800},
                       {"rang": 5, "numero": 5, "tarif": "Plein tarif", "prixCentimes": 2850}],
        } | billet,
    }


@pytest.fixture
def boite(monkeypatch):
    envois = []
    monkeypatch.setattr(messagerie, "envoyer", envois.append)
    return envois


def corps(message, sous_type):
    return message.get_body((sous_type,)).get_content()


def test_confirmation_payee(boite):
    assert api.post("/api/v1/emails", json=demande()).status_code == 204
    [m] = boite
    assert m["To"] == "camille@exemple.fr"
    assert m["Subject"] == "Votre billet pour Les Heures pâles"
    assert m["Message-ID"] == "<11111111-1111-1111-1111-111111111111@guichet>"
    for texte in (corps(m, "plain"), corps(m, "html")):
        assert "ABCDE FGHJK" in texte
        # 19 h en temps universel, 20 h à Paris en hiver.
        assert "samedi 19 décembre, 20 h 00" in texte
        assert "E4" in texte and "28,50 €" in texte
        assert "56,50 € ont été payés par carte" in texte
        assert "http://localhost:3000/reservations/ABCDEFGHJK" in texte


def test_qr_code_du_billet(boite):
    for type_ in ("CONFIRMATION", "RAPPEL", "ANNULATION"):
        api.post("/api/v1/emails", json=demande(type_))
    *valables, annulation = boite
    for m in valables:
        assert 'src="cid:qr-code"' in corps(m, "html")
        [image] = [p for p in m.walk() if p.get_content_type() == "image/png"]
        assert image["Content-ID"] == "<qr-code>"
        assert image.get_content().startswith(b"\x89PNG")
    assert "cid:" not in corps(annulation, "html")
    assert not [p for p in annulation.walk() if p.get_content_type() == "image/png"]


def test_confirmation_a_regler_sur_place(boite):
    api.post("/api/v1/emails", json=demande(payee=False))
    assert "à régler sur place" in corps(boite[0], "plain")


def test_rappel_et_annulation(boite):
    api.post("/api/v1/emails", json=demande("RAPPEL"))
    api.post("/api/v1/emails", json=demande("ANNULATION"))
    rappel, annulation = boite
    assert rappel["Subject"].startswith("C'est bientôt : Les Heures pâles")
    assert "56,50 € vous sont remboursés" in corps(annulation, "plain")
    assert "ABCDE" not in corps(annulation, "plain").split("Voir la réservation")[0]


def test_le_html_est_echappe(boite):
    api.post("/api/v1/emails", json=demande(titre="<script>alert(1)</script>"))
    assert "<script>" not in corps(boite[0], "html")


def test_demande_invalide(boite):
    assert api.post("/api/v1/emails", json=demande("PUBLICITE")).status_code == 422
    assert api.post("/api/v1/emails", json=demande(debut="2026-12-19T19:00:00")).status_code == 422
    assert boite == []


def test_messagerie_en_panne(monkeypatch):
    def refuser(_):
        raise smtplib.SMTPServerDisconnected

    monkeypatch.setattr(messagerie, "envoyer", refuser)
    assert api.post("/api/v1/emails", json=demande()).status_code == 503


def test_metriques(boite, monkeypatch):
    def compte(resultat):
        return REGISTRY.get_sample_value("guichet_emails_total", {"type": "RAPPEL", "resultat": resultat})

    envoyes, echecs = compte("envoye"), compte("echec")
    api.post("/api/v1/emails", json=demande("RAPPEL"))
    monkeypatch.setattr(messagerie, "envoyer", Mock(side_effect=ConnectionRefusedError))
    api.post("/api/v1/emails", json=demande("RAPPEL"))
    assert (compte("envoye"), compte("echec")) == (envoyes + 1, echecs + 1)
    assert 'guichet_emails_total{resultat="echec",type="RAPPEL"}' in api.get("/metrics").text


def test_sante():
    assert api.get("/sante").json() == {"statut": "ok"}
