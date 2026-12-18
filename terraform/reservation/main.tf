resource "kubernetes_namespace_v1" "reservation" {
  metadata {
    name = "guichet-reservation"
  }
}

resource "kubernetes_secret_v1" "reservation" {
  metadata {
    name      = "reservation"
    namespace = kubernetes_namespace_v1.reservation.metadata[0].name
  }

  data_wo = {
    DB_PASSWORD       = var.mot_de_passe_base
    STRIPE_SECRET_KEY = var.cle_stripe
  }
  data_wo_revision = var.revision_secrets
}

# Accessible seulement dans le cluster : c'est le front qui l'appelle.
resource "kubernetes_service_v1" "reservation" {
  metadata {
    name      = "reservation"
    namespace = kubernetes_namespace_v1.reservation.metadata[0].name
  }

  spec {
    selector = {
      app = "reservation"
    }

    port {
      port = 8080
    }
  }
}

resource "kubernetes_deployment_v1" "reservation" {
  metadata {
    name      = "reservation"
    namespace = kubernetes_namespace_v1.reservation.metadata[0].name
  }

  spec {
    replicas = 1

    selector {
      match_labels = {
        app = "reservation"
      }
    }

    template {
      metadata {
        labels = {
          app = "reservation"
        }
        # Relance le pod quand les secrets changent.
        annotations = {
          "guichet/revision-secrets" = tostring(var.revision_secrets)
          # Prometheus lit les métriques de chaque pod qui porte ces annotations.
          "prometheus.io/scrape" = "true"
          "prometheus.io/port"   = "8080"
          "prometheus.io/path"   = "/actuator/prometheus"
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
          name              = "reservation"
          image             = local.image
          image_pull_policy = "IfNotPresent"

          env {
            name  = "DB_URL"
            value = "jdbc:postgresql://${kubernetes_service_v1.base.metadata[0].name}:5432/reservation"
          }
          env {
            name  = "DB_USER"
            value = "reservation"
          }
          env {
            name  = "CATALOGUE_URL"
            value = var.url_catalogue
          }
          env {
            name  = "NOTIFICATION_URL"
            value = var.url_notification
          }
          env {
            name  = "SITE_URL"
            value = var.url_site
          }
          env {
            name  = "STRIPE_PUBLISHABLE_KEY"
            value = var.cle_publique_stripe
          }
          env_from {
            secret_ref {
              name = kubernetes_secret_v1.reservation.metadata[0].name
            }
          }

          port {
            container_port = 8080
          }

          startup_probe {
            http_get {
              path = "/actuator/health/liveness"
              port = 8080
            }
            period_seconds    = 5
            failure_threshold = 36
          }
          readiness_probe {
            http_get {
              path = "/actuator/health/readiness"
              port = 8080
            }
          }
          liveness_probe {
            http_get {
              path = "/actuator/health/liveness"
              port = 8080
            }
          }

          security_context {
            allow_privilege_escalation = false
            capabilities {
              drop = ["ALL"]
            }
          }

          resources {
            requests = {
              cpu    = "100m"
              memory = "320Mi"
            }
            limits = {
              memory = "512Mi"
            }
          }
        }
      }
    }
  }

  # Sans base prête, l'application redémarrerait en boucle.
  depends_on = [kubernetes_stateful_set_v1.base]
}
