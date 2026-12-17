resource "kubernetes_namespace_v1" "notification" {
  metadata {
    name = "guichet-notification"
  }
}

resource "kubernetes_secret_v1" "notification" {
  metadata {
    name      = "notification"
    namespace = kubernetes_namespace_v1.notification.metadata[0].name
  }

  data_wo = {
    SMTP_UTILISATEUR  = var.smtp_utilisateur
    SMTP_MOT_DE_PASSE = var.smtp_mot_de_passe
  }
  data_wo_revision = var.revision_secrets
}

# Accessible seulement dans le cluster : c'est le service des réservations qui l'appelle.
resource "kubernetes_service_v1" "notification" {
  metadata {
    name      = "notification"
    namespace = kubernetes_namespace_v1.notification.metadata[0].name
  }

  spec {
    selector = {
      app = "notification"
    }

    port {
      port = 8080
    }
  }
}

resource "kubernetes_deployment_v1" "notification" {
  metadata {
    name      = "notification"
    namespace = kubernetes_namespace_v1.notification.metadata[0].name
  }

  spec {
    replicas = 1

    selector {
      match_labels = {
        app = "notification"
      }
    }

    template {
      metadata {
        labels = {
          app = "notification"
        }
        # Relance le pod quand les secrets changent.
        annotations = {
          "guichet/revision-secrets" = tostring(var.revision_secrets)
          # Prometheus lit les métriques de chaque pod qui porte ces annotations.
          "prometheus.io/scrape" = "true"
          "prometheus.io/port"   = "8080"
          "prometheus.io/path"   = "/metrics"
        }
      }

      spec {
        security_context {
          run_as_non_root = true
          seccomp_profile {
            type = "RuntimeDefault"
          }
        }

        container {
          name              = "notification"
          image             = local.image
          image_pull_policy = "IfNotPresent"

          env {
            name  = "SMTP_HOTE"
            value = local.boite_essai ? kubernetes_service_v1.boite_reception[0].metadata[0].name : var.smtp_hote
          }
          env {
            name  = "SMTP_PORT"
            value = tostring(local.boite_essai ? 1025 : var.smtp_port)
          }
          env {
            name  = "SMTP_CHIFFREMENT"
            value = local.boite_essai ? "aucun" : var.smtp_chiffrement
          }
          env {
            name  = "EXPEDITEUR"
            value = var.expediteur
          }
          env_from {
            secret_ref {
              name = kubernetes_secret_v1.notification.metadata[0].name
            }
          }

          port {
            container_port = 8080
          }

          readiness_probe {
            http_get {
              path = "/sante"
              port = 8080
            }
          }
          liveness_probe {
            http_get {
              path = "/sante"
              port = 8080
            }
            initial_delay_seconds = 10
          }

          security_context {
            allow_privilege_escalation = false
            capabilities {
              drop = ["ALL"]
            }
          }

          resources {
            requests = {
              cpu    = "50m"
              memory = "64Mi"
            }
            limits = {
              memory = "128Mi"
            }
          }
        }
      }
    }
  }
}
