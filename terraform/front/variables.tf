variable "kubeconfig" {
  description = "Fichier d'accès au cluster."
  type        = string
  default     = "~/.kube/vagrant-config"
}

variable "version_image" {
  description = "Version de l'image guichet/front, déjà chargée sur les workers."
  type        = string
  default     = "0.1.0"
}

variable "exemplaires" {
  description = "Nombre de pods du front."
  type        = number
  default     = 2
}

variable "port_public" {
  description = "Port ouvert sur chaque nœud du cluster."
  type        = number
  default     = 30080

  validation {
    condition     = var.port_public >= 30000 && var.port_public <= 32767
    error_message = "Kubernetes n'accepte que les ports 30000 à 32767."
  }
}

variable "url_catalogue" {
  description = "Adresse du catalogue dans le cluster (sortie « url_interne » du projet catalogue)."
  type        = string
  default     = "http://catalogue.guichet-catalogue:8080"
}
