resource "kubernetes_namespace_v1" "loki" {
  metadata {
    name = "guichet-loki"
  }
}

resource "kubernetes_config_map_v1" "loki" {
  metadata {
    name      = "loki"
    namespace = kubernetes_namespace_v1.loki.metadata[0].name
  }

  data = {
    "loki.yml" = file("${path.module}/loki.yml")
  }
}

# Accessible seulement dans le cluster : Loki n'a pas de mot de passe, c'est le tableau de bord qui l'interroge.
resource "kubernetes_service_v1" "loki" {
  metadata {
    name      = "loki"
    namespace = kubernetes_namespace_v1.loki.metadata[0].name
  }

  spec {
    selector = {
      app = "loki"
    }

    port {
      port = 3100
    }
  }
}

resource "kubernetes_stateful_set_v1" "loki" {
  metadata {
    name      = "loki"
    namespace = kubernetes_namespace_v1.loki.metadata[0].name
  }

  spec {
    service_name = kubernetes_service_v1.loki.metadata[0].name
    replicas     = 1

    selector {
      match_labels = {
        app = "loki"
      }
    }

    template {
      metadata {
        labels = {
          app = "loki"
        }
        # Relance le pod quand la configuration change.
        annotations = {
          "guichet/configuration" = sha256(file("${path.module}/loki.yml"))
        }
      }

      spec {
        automount_service_account_token = false

        security_context {
          run_as_non_root = true
          run_as_user     = 10001
          run_as_group    = 10001
          seccomp_profile {
            type = "RuntimeDefault"
          }
        }

        # Kubernetes crée le dossier du nœud au nom de root.
        init_container {
          name    = "droits"
          image   = "busybox:1.37"
          command = ["chown", "10001:10001", "/donnees"]

          security_context {
            run_as_non_root            = false
            run_as_user                = 0
            allow_privilege_escalation = false
            capabilities {
              drop = ["ALL"]
              add  = ["CHOWN"]
            }
          }

          volume_mount {
            name       = "donnees"
            mount_path = "/donnees"
          }
        }

        container {
          name  = "loki"
          image = "grafana/loki:3.7.11"
          args  = ["-config.file=/etc/loki/loki.yml"]

          port {
            container_port = 3100
          }

          readiness_probe {
            http_get {
              path = "/ready"
              port = 3100
            }
          }
          liveness_probe {
            tcp_socket {
              port = 3100
            }
            initial_delay_seconds = 30
          }

          security_context {
            allow_privilege_escalation = false
            capabilities {
              drop = ["ALL"]
            }
          }

          env {
            name  = "GOMEMLIMIT"
            value = "260MiB"
          }

          resources {
            requests = {
              cpu    = "50m"
              memory = "128Mi"
            }
            limits = {
              memory = "320Mi"
            }
          }

          volume_mount {
            name       = "configuration"
            mount_path = "/etc/loki"
          }
          volume_mount {
            name       = "donnees"
            mount_path = "/loki"
          }
        }

        volume {
          name = "configuration"
          config_map {
            name = kubernetes_config_map_v1.loki.metadata[0].name
          }
        }
        volume {
          name = "donnees"
          persistent_volume_claim {
            claim_name = kubernetes_persistent_volume_claim_v1.donnees.metadata[0].name
          }
        }
      }
    }
  }
}
