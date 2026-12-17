# Le cluster n'a pas de stockage automatique : le volume est un dossier d'un worker.

locals {
  classe_stockage = "guichet-prometheus"
  volume_demande  = "donnees"
}

resource "kubernetes_persistent_volume_v1" "donnees" {
  metadata {
    name = "guichet-prometheus"
  }

  spec {
    capacity = {
      storage = var.taille_donnees
    }
    access_modes                     = ["ReadWriteOnce"]
    persistent_volume_reclaim_policy = "Retain"
    storage_class_name               = local.classe_stockage

    claim_ref {
      namespace = kubernetes_namespace_v1.prometheus.metadata[0].name
      name      = local.volume_demande
    }

    persistent_volume_source {
      host_path {
        path = var.dossier_donnees
        type = "DirectoryOrCreate"
      }
    }

    node_affinity {
      required {
        node_selector_term {
          match_expressions {
            key      = "kubernetes.io/hostname"
            operator = "In"
            values   = [var.noeud_donnees]
          }
        }
      }
    }
  }
}

resource "kubernetes_persistent_volume_claim_v1" "donnees" {
  metadata {
    name      = local.volume_demande
    namespace = kubernetes_namespace_v1.prometheus.metadata[0].name
  }

  spec {
    access_modes       = ["ReadWriteOnce"]
    storage_class_name = local.classe_stockage
    volume_name        = kubernetes_persistent_volume_v1.donnees.metadata[0].name

    resources {
      requests = {
        storage = var.taille_donnees
      }
    }
  }
}
