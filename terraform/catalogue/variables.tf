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

variable "profil_spring" {
  description = "« demo » charge des événements fictifs si la base est vide. Vide pour un vrai catalogue."
  type        = string
  default     = "demo"
}

variable "noeud_base" {
  description = "Nœud qui garde les données de PostgreSQL."
  type        = string
  default     = "worker2"
}

variable "dossier_base" {
  description = "Dossier des données sur ce nœud. « terraform destroy » ne l'efface pas."
  type        = string
  default     = "/var/lib/guichet/catalogue"
}

variable "taille_base" {
  description = "Espace annoncé pour la base."
  type        = string
  default     = "5Gi"
}

# « ephemeral » : ces valeurs ne sont écrites ni dans l'état ni dans un plan enregistré.
variable "mot_de_passe_base" {
  description = "Mot de passe PostgreSQL. Il n'est lu qu'à la création de la base."
  type        = string
  sensitive   = true
  ephemeral   = true

  validation {
    condition     = length(var.mot_de_passe_base) >= 16
    error_message = "Le mot de passe doit faire au moins 16 caractères."
  }
}

variable "cle_admin" {
  description = "Clé attendue dans l'en-tête X-API-Key par les routes d'administration."
  type        = string
  sensitive   = true
  ephemeral   = true

  validation {
    condition     = length(var.cle_admin) >= 16
    error_message = "La clé doit faire au moins 16 caractères."
  }
}

variable "revision_secrets" {
  description = "À augmenter après un changement dans secrets.auto.tfvars, sinon Terraform ne le voit pas."
  type        = number
  default     = 1
}
