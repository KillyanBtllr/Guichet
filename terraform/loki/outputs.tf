output "url_interne" {
  description = "Adresse de Loki pour les autres applications du cluster."
  value       = "http://${kubernetes_service_v1.loki.metadata[0].name}.${kubernetes_namespace_v1.loki.metadata[0].name}:3100"
}
