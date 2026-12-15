# Boîte aux lettres d'essai (Mailpit) : elle reçoit les emails et ne les envoie nulle part.
# Elle n'existe que si aucun vrai serveur d'envoi n'est indiqué, et se vide à chaque redémarrage.

locals {
  boite_essai = var.smtp_hote == ""
}

# Réception, seulement depuis le cluster.
resource "kubernetes_service_v1" "boite_reception" {
  count = local.boite_essai ? 1 : 0

  metadata {
    name      = "boite-smtp"
    namespace = kubernetes_namespace_v1.notification.metadata[0].name
  }

  spec {
    selector = {
      app = "boite"
    }

    port {
      port = 1025
    }
  }
}

# Lecture, depuis un navigateur.
resource "kubernetes_service_v1" "boite_lecture" {
  count = local.boite_essai ? 1 : 0

  metadata {
    name      = "boite"
    namespace = kubernetes_namespace_v1.notification.metadata[0].name
  }

  spec {
    type = "NodePort"
    selector = {
      app = "boite"
    }

    port {
      port      = 8025
      node_port = var.port_boite
    }
  }
}

resource "kubernetes_deployment_v1" "boite" {
  count = local.boite_essai ? 1 : 0

  metadata {
    name      = "boite"
    namespace = kubernetes_namespace_v1.notification.metadata[0].name
  }

  spec {
    replicas = 1

    selector {
      match_labels = {
        app = "boite"
      }
    }

    template {
      metadata {
        labels = {
          app = "boite"
        }
      }

      spec {
        security_context {
          run_as_non_root = true
          run_as_user     = 1000
          seccomp_profile {
            type = "RuntimeDefault"
          }
        }

        container {
          name  = "mailpit"
          image = "axllent/mailpit:v1.35"

          port {
            container_port = 1025
          }
          port {
            container_port = 8025
          }

          readiness_probe {
            http_get {
              path = "/readyz"
              port = 8025
            }
            period_seconds = 5
          }

          security_context {
            allow_privilege_escalation = false
            capabilities {
              drop = ["ALL"]
            }
          }

          resources {
            requests = {
              cpu    = "10m"
              memory = "32Mi"
            }
            limits = {
              memory = "96Mi"
            }
          }
        }
      }
    }
  }
}
