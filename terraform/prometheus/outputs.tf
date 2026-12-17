output "url_interne" {
  description = "Adresse de Prometheus pour les autres applications du cluster."
  value       = "http://${kubernetes_service_v1.prometheus.metadata[0].name}.${kubernetes_namespace_v1.prometheus.metadata[0].name}:9090"
}
