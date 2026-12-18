-- Ouvre le formulaire de paiement intégré au site. Vide quand on paie sur la page de Stripe.
alter table reservation add column paiement_secret text;
