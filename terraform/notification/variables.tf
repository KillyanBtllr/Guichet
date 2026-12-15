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

variable "smtp_hote" {
  description = "Serveur d'envoi d'emails. Vide : les emails restent dans une boîte d'essai, lisible sur « port_boite »."
  type        = string
  default     = ""
}

variable "smtp_port" {
  description = "Port de ce serveur."
  type        = number
  default     = 587
}

variable "smtp_chiffrement" {
  description = "« starttls » (port 587 en général), « ssl » (port 465) ou « aucun »."
  type        = string
  default     = "starttls"

  validation {
    condition     = contains(["starttls", "ssl", "aucun"], var.smtp_chiffrement)
    error_message = "Les valeurs possibles sont starttls, ssl et aucun."
  }
}

variable "expediteur" {
  description = "Adresse d'envoi. Un vrai serveur refuse en général une adresse qui n'est pas à toi."
  type        = string
  default     = "Guichet <billets@guichet.test>"
}

variable "port_boite" {
  description = "Port de la boîte d'essai, ouvert sur chaque nœud. Toute personne qui atteint ce port lit les emails."
  type        = number
  default     = 30025

  validation {
    condition     = var.port_boite >= 30000 && var.port_boite <= 32767
    error_message = "Kubernetes n'accepte que les ports 30000 à 32767."
  }
}

# « ephemeral » : ces valeurs ne sont écrites ni dans l'état ni dans un plan enregistré.
variable "smtp_utilisateur" {
  description = "Compte du serveur d'envoi."
  type        = string
  default     = ""
  sensitive   = true
  ephemeral   = true
}

variable "smtp_mot_de_passe" {
  description = "Mot de passe de ce compte."
  type        = string
  default     = ""
  sensitive   = true
  ephemeral   = true
}

variable "revision_secrets" {
  description = "À augmenter après un changement du compte ou du mot de passe, sinon Terraform ne le voit pas."
  type        = number
  default     = 1
}
