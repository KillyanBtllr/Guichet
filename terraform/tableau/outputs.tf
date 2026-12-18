output "port_public" {
  description = "Le tableau de bord répond sur ce port, sur l'adresse de n'importe quel nœud. Sans mot de passe."
  value       = var.port_public
}

output "url_locale" {
  description = "Adresse de test depuis l'ordinateur, après « kubectl port-forward » (voir le README)."
  value       = "http://localhost:${var.port_public}"
}
