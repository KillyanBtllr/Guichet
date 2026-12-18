resource "kubernetes_namespace_v1" "prometheus" {
  metadata {
    name = "guichet-prometheus"
  }
}

resource "kubernetes_config_map_v1" "prometheus" {
  metadata {
    name      = "prometheus"
    namespace = kubernetes_namespace_v1.prometheus.metadata[0].name
  }

  data = {
    "prometheus.yml" = file("${path.module}/prometheus.yml")
    "regles.yml"     = file("${path.module}/regles.yml")
  }
}

# Accessible seulement dans le cluster : Prometheus n'a pas de mot de passe, c'est le tableau de bord qui l'interroge.
resource "kubernetes_service_v1" "prometheus" {
  metadata {
    name      = "prometheus"
    namespace = kubernetes_namespace_v1.prometheus.metadata[0].name
  }

  spec {
    selector = {
      app = "prometheus"
    }

    port {
      port = 9090
    }
  }
}

resource "kubernetes_stateful_set_v1" "prometheus" {
  metadata {
    name      = "prometheus"
    namespace = kubernetes_namespace_v1.prometheus.metadata[0].name
  }

  spec {
    service_name = kubernetes_service_v1.prometheus.metadata[0].name
    replicas     = 1

    selector {
      match_labels = {
        app = "prometheus"
      }
    }

    template {
      metadata {
        labels = {
          app = "prometheus"
        }
        # Relance le pod quand la configuration change.
        annotations = {
          "guichet/configuration" = sha256(join("", [file("${path.module}/prometheus.yml"), file("${path.module}/regles.yml")]))
        }
      }

      spec {
        service_account_name = kubernetes_service_account_v1.prometheus.metadata[0].name

        security_context {
          run_as_non_root = true
          run_as_user     = 65534
          run_as_group    = 65534
          seccomp_profile {
            type = "RuntimeDefault"
          }
        }

        # Kubernetes crée le dossier du nœud au nom de root.
        init_container {
          name    = "droits"
          image   = "busybox:1.37"
          command = ["chown", "65534:65534", "/donnees"]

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
          name  = "prometheus"
          image = "prom/prometheus:v3.17.0"
          args = [
            "--config.file=/etc/prometheus/prometheus.yml",
            "--storage.tsdb.path=/prometheus",
            # 35 jours : le SLO porte sur 30 jours glissants.
            "--storage.tsdb.retention.time=35d",
            "--storage.tsdb.retention.size=2GB",
          ]

          port {
            container_port = 9090
          }

          readiness_probe {
            http_get {
              path = "/-/ready"
              port = 9090
            }
          }
          liveness_probe {
            http_get {
              path = "/-/healthy"
              port = 9090
            }
            initial_delay_seconds = 30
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
              memory = "320Mi"
            }
          }

          volume_mount {
            name       = "configuration"
            mount_path = "/etc/prometheus"
          }
          volume_mount {
            name       = "donnees"
            mount_path = "/prometheus"
          }
        }

        volume {
          name = "configuration"
          config_map {
            name = kubernetes_config_map_v1.prometheus.metadata[0].name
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

  depends_on = [kubernetes_cluster_role_binding_v1.prometheus]
}
