variable "kubeconfig" {
  description = "Fichier d'accès au cluster."
  type        = string
  default     = "~/.kube/vagrant-config"
}

variable "version_image" {
  description = "« latest », ou l'identifiant complet d'un commit publié pour revenir à une ancienne version."
  type        = string
  default     = "latest"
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

variable "url_reservation" {
  description = "Adresse des réservations dans le cluster (sortie « url_interne » du projet reservation)."
  type        = string
  default     = "http://reservation.guichet-reservation:8080"
}
