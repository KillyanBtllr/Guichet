variable "kubeconfig" {
  description = "Fichier d'accès au cluster."
  type        = string
  default     = "~/.kube/vagrant-config"
}

variable "noeud_donnees" {
  description = "Nœud qui garde les métriques."
  type        = string
  default     = "worker1"
}

variable "dossier_donnees" {
  description = "Dossier des données sur ce nœud. « terraform destroy » ne l'efface pas."
  type        = string
  default     = "/var/lib/guichet/prometheus"
}

variable "taille_donnees" {
  description = "Espace annoncé pour ces données."
  type        = string
  default     = "3Gi"
}
