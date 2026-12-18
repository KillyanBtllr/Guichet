variable "kubeconfig" {
  description = "Fichier d'accès au cluster."
  type        = string
  default     = "~/.kube/vagrant-config"
}

variable "port_public" {
  description = "Port du tableau de bord, ouvert sur chaque nœud du cluster. Grafana garde le port 30030."
  type        = number
  default     = 30031

  validation {
    condition     = var.port_public >= 30000 && var.port_public <= 32767
    error_message = "Kubernetes n'accepte que les ports 30000 à 32767."
  }
}

variable "url_prometheus" {
  description = "Adresse de Prometheus dans le cluster (sortie « url_interne » du projet prometheus)."
  type        = string
  default     = "http://prometheus.guichet-prometheus:9090"
}

variable "url_loki" {
  description = "Adresse de Loki dans le cluster (sortie « url_interne » du projet loki)."
  type        = string
  default     = "http://loki.guichet-loki:3100"
}
