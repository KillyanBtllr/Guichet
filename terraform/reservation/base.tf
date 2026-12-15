# Base PostgreSQL privée des réservations : aucune autre application ne doit s'y connecter.

locals {
  classe_stockage = "guichet-reservation"
  volume_demande  = "donnees-base"
}

# Le cluster n'a pas de stockage automatique : le volume est un dossier d'un worker.
resource "kubernetes_persistent_volume_v1" "base" {
  metadata {
    name = "guichet-reservation-base"
  }

  spec {
    capacity = {
      storage = var.taille_base
    }
    access_modes                     = ["ReadWriteOnce"]
    persistent_volume_reclaim_policy = "Retain"
    storage_class_name               = local.classe_stockage

    claim_ref {
      namespace = kubernetes_namespace_v1.reservation.metadata[0].name
      name      = local.volume_demande
    }

    persistent_volume_source {
      host_path {
        path = var.dossier_base
        type = "DirectoryOrCreate"
      }
    }

    node_affinity {
      required {
        node_selector_term {
          match_expressions {
            key      = "kubernetes.io/hostname"
            operator = "In"
            values   = [var.noeud_base]
          }
        }
      }
    }
  }
}

resource "kubernetes_persistent_volume_claim_v1" "base" {
  metadata {
    name      = local.volume_demande
    namespace = kubernetes_namespace_v1.reservation.metadata[0].name
  }

  spec {
    access_modes       = ["ReadWriteOnce"]
    storage_class_name = local.classe_stockage
    volume_name        = kubernetes_persistent_volume_v1.base.metadata[0].name

    resources {
      requests = {
        storage = var.taille_base
      }
    }
  }
}

resource "kubernetes_service_v1" "base" {
  metadata {
    name      = "reservation-db"
    namespace = kubernetes_namespace_v1.reservation.metadata[0].name
  }

  spec {
    cluster_ip = "None"
    selector = {
      app = "reservation-db"
    }

    port {
      port = 5432
    }
  }
}

resource "kubernetes_stateful_set_v1" "base" {
  metadata {
    name      = "reservation-db"
    namespace = kubernetes_namespace_v1.reservation.metadata[0].name
  }

  spec {
    service_name = kubernetes_service_v1.base.metadata[0].name
    replicas     = 1

    selector {
      match_labels = {
        app = "reservation-db"
      }
    }

    template {
      metadata {
        labels = {
          app = "reservation-db"
        }
      }

      spec {
        container {
          name  = "postgres"
          image = "postgres:18-alpine"

          env {
            name  = "POSTGRES_DB"
            value = "reservation"
          }
          env {
            name  = "POSTGRES_USER"
            value = "reservation"
          }
          env {
            name = "POSTGRES_PASSWORD"
            value_from {
              secret_key_ref {
                name = kubernetes_secret_v1.reservation.metadata[0].name
                key  = "DB_PASSWORD"
              }
            }
          }

          port {
            container_port = 5432
          }

          readiness_probe {
            exec {
              command = ["pg_isready", "-U", "reservation", "-h", "127.0.0.1"]
            }
            period_seconds = 5
          }

          resources {
            requests = {
              cpu    = "50m"
              memory = "128Mi"
            }
            limits = {
              memory = "256Mi"
            }
          }

          volume_mount {
            name       = "donnees"
            mount_path = "/var/lib/postgresql"
          }
        }

        volume {
          name = "donnees"
          persistent_volume_claim {
            claim_name = kubernetes_persistent_volume_claim_v1.base.metadata[0].name
          }
        }
      }
    }
  }

  # La première fois, le nœud télécharge l'image PostgreSQL.
  timeouts {
    create = "15m"
    update = "15m"
  }
}
