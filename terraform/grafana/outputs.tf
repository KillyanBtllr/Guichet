output "port_public" {
  description = "Grafana répond sur ce port, sur l'adresse de n'importe quel nœud. Le compte est « admin ». Les tableaux de bord sont dans le projet tableau (port 30031)."
  value       = var.port_public
}
