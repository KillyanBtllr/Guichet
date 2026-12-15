output "url_interne" {
  description = "Adresse des notifications pour les autres applications du cluster."
  value       = "http://${kubernetes_service_v1.notification.metadata[0].name}.${kubernetes_namespace_v1.notification.metadata[0].name}:8080"
}

output "port_boite" {
  description = "Les emails se lisent sur ce port, sur l'adresse de n'importe quel nœud. Vide avec un vrai serveur d'envoi."
  value       = local.boite_essai ? var.port_boite : null
}
