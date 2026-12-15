output "url_interne" {
  description = "Adresse des réservations pour les autres applications du cluster."
  value       = "http://${kubernetes_service_v1.reservation.metadata[0].name}.${kubernetes_namespace_v1.reservation.metadata[0].name}:8080"
}
