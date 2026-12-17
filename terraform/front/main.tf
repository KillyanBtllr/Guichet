resource "kubernetes_namespace_v1" "front" {
  metadata {
    name = "guichet-front"
  }
}

resource "kubernetes_service_v1" "front" {
  metadata {
    name      = "front"
    namespace = kubernetes_namespace_v1.front.metadata[0].name
  }

  spec {
    type = "NodePort"
    selector = {
      app = "front"
    }

    port {
      port      = 3000
      node_port = var.port_public
    }
  }
}

resource "kubernetes_deployment_v1" "front" {
  metadata {
    name      = "front"
    namespace = kubernetes_namespace_v1.front.metadata[0].name
  }

  spec {
    replicas = var.exemplaires

    selector {
      match_labels = {
        app = "front"
      }
    }

    template {
      metadata {
        labels = {
          app = "front"
        }
        annotations = {
          # Prometheus lit les métriques de chaque pod qui porte ces annotations.
          "prometheus.io/scrape" = "true"
          "prometheus.io/port"   = "9464"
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

        # Un exemplaire par worker quand c'est possible.
        topology_spread_constraint {
          max_skew           = 1
          topology_key       = "kubernetes.io/hostname"
          when_unsatisfiable = "ScheduleAnyway"
          label_selector {
            match_labels = {
              app = "front"
            }
          }
        }

        container {
          name              = "front"
          image             = local.image
          image_pull_policy = "IfNotPresent"

          env {
            name  = "CATALOGUE_URL"
            value = var.url_catalogue
          }
          env {
            name  = "RESERVATION_URL"
            value = var.url_reservation
          }
          # Port à part, absent du service : les métriques ne sont pas publiques.
          env {
            name  = "METRIQUES_PORT"
            value = "9464"
          }

          port {
            container_port = 3000
          }
          port {
            container_port = 9464
          }

          readiness_probe {
            http_get {
              path = "/sante"
              port = 3000
            }
          }
          liveness_probe {
            http_get {
              path = "/sante"
              port = 3000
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
              memory = "128Mi"
            }
            limits = {
              memory = "256Mi"
            }
          }
        }
      }
    }
  }
}
