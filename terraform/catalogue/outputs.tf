output "url_interne" {
  description = "Adresse du catalogue pour les autres applications du cluster."
  value       = "http://${kubernetes_service_v1.catalogue.metadata[0].name}.${kubernetes_namespace_v1.catalogue.metadata[0].name}:8080"
}
