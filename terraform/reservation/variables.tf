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

variable "url_site" {
  description = "Adresse publique du site : Stripe y renvoie l'acheteur, les emails y mènent."
  type        = string
  default     = "http://192.168.245.11:30080"
}

variable "url_catalogue" {
  description = "Adresse du catalogue dans le cluster (sortie « url_interne » du projet catalogue)."
  type        = string
  default     = "http://catalogue.guichet-catalogue:8080"
}

variable "url_notification" {
  description = "Adresse des notifications dans le cluster (sortie « url_interne » du projet notification)."
  type        = string
  default     = "http://notification.guichet-notification:8080"
}

variable "noeud_base" {
  description = "Nœud qui garde les données de PostgreSQL."
  type        = string
  default     = "worker1"
}

variable "dossier_base" {
  description = "Dossier des données sur ce nœud. « terraform destroy » ne l'efface pas."
  type        = string
  default     = "/var/lib/guichet/reservation"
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

variable "cle_stripe" {
  description = "Clé secrète Stripe. Vide : rien n'est payé en ligne, les places se règlent sur place."
  type        = string
  default     = ""
  sensitive   = true
  ephemeral   = true

  validation {
    condition     = var.cle_stripe == "" || can(regex("^(sk|rk)_(test|live)_", var.cle_stripe))
    error_message = "Il faut la clé secrète (sk_test_…), pas la clé publique (pk_test_…)."
  }
}

variable "cle_publique_stripe" {
  description = "Clé publique Stripe. Vide : on paie sur la page de Stripe au lieu du formulaire intégré au site."
  type        = string
  default     = ""

  validation {
    condition     = var.cle_publique_stripe == "" || can(regex("^pk_(test|live)_", var.cle_publique_stripe))
    error_message = "Il faut la clé publique (pk_test_…). Elle est envoyée au navigateur : jamais la clé secrète ici."
  }
}

variable "revision_secrets" {
  description = "À augmenter après un changement dans secrets.auto.tfvars, sinon Terraform ne le voit pas."
  type        = number
  default     = 1
}
