variable "kubeconfig" {
  description = "Fichier d'accès au cluster."
  type        = string
  default     = "~/.kube/vagrant-config"
}

variable "url_loki" {
  description = "Adresse de Loki dans le cluster (sortie « url_interne » du projet loki)."
  type        = string
  default     = "http://loki.guichet-loki:3100"
}
