variable "kubeconfig" {
  description = "Fichier d'accès au cluster."
  type        = string
  default     = "~/.kube/vagrant-config"
}

variable "noeud_donnees" {
  description = "Nœud qui garde les comptes et les tableaux de bord créés dans Grafana."
  type        = string
  default     = "worker2"
}

variable "dossier_donnees" {
  description = "Dossier des données sur ce nœud. « terraform destroy » ne l'efface pas."
  type        = string
  default     = "/var/lib/guichet/grafana"
}

variable "taille_donnees" {
  description = "Espace annoncé pour ces données."
  type        = string
  default     = "1Gi"
}

variable "port_public" {
  description = "Port de Grafana, ouvert sur chaque nœud du cluster."
  type        = number
  default     = 30030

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

# « ephemeral » : cette valeur n'est écrite ni dans l'état ni dans un plan enregistré.
variable "mot_de_passe_admin" {
  description = "Mot de passe du compte « admin ». Il n'est lu qu'au premier démarrage : ensuite, il se change dans Grafana."
  type        = string
  sensitive   = true
  ephemeral   = true

  validation {
    condition     = length(var.mot_de_passe_admin) >= 12
    error_message = "Le mot de passe doit faire au moins 12 caractères."
  }
}
