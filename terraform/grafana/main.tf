locals {
  sources = file("${path.module}/provisioning/datasources/sources.yml")
}

resource "kubernetes_namespace_v1" "grafana" {
  metadata {
    name = "guichet-grafana"
  }
}

resource "kubernetes_secret_v1" "grafana" {
  metadata {
    name      = "grafana"
    namespace = kubernetes_namespace_v1.grafana.metadata[0].name
  }

  data_wo = {
    GF_SECURITY_ADMIN_PASSWORD = var.mot_de_passe_admin
  }
  data_wo_revision = 2
}

# Seulement les sources de données : les tableaux de bord sont dans le tableau de bord personnalisé
# (projet tableau). Grafana reste disponible pour Explorer, les alertes et les réglages.
resource "kubernetes_config_map_v1" "provisioning" {
  metadata {
    name      = "provisioning"
    namespace = kubernetes_namespace_v1.grafana.metadata[0].name
  }

  data = {
    "sources.yml" = local.sources
  }
}

resource "kubernetes_service_v1" "grafana" {
  metadata {
    name      = "grafana"
    namespace = kubernetes_namespace_v1.grafana.metadata[0].name
  }

  spec {
    type = "NodePort"
    selector = {
      app = "grafana"
    }

    port {
      port      = 3000
      node_port = var.port_public
    }
  }
}

resource "kubernetes_stateful_set_v1" "grafana" {
  metadata {
    name      = "grafana"
    namespace = kubernetes_namespace_v1.grafana.metadata[0].name
  }

  spec {
    service_name = kubernetes_service_v1.grafana.metadata[0].name
    replicas     = 1

    selector {
      match_labels = {
        app = "grafana"
      }
    }

    template {
      metadata {
        labels = {
          app = "grafana"
        }
        # Relance le pod quand une source change.
        annotations = {
          "guichet/configuration" = sha256(local.sources)
        }
      }

      spec {
        automount_service_account_token = false
        # Sinon Kubernetes ajoute des variables GRAFANA_* qui n'ont rien à voir avec la configuration.
        enable_service_links = false

        security_context {
          run_as_non_root = true
          run_as_user     = 472
          run_as_group    = 472
          seccomp_profile {
            type = "RuntimeDefault"
          }
        }

        # Kubernetes crée le dossier du nœud au nom de root.
        init_container {
          name    = "droits"
          image   = "busybox:1.37"
          command = ["chown", "472:472", "/donnees"]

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
          name  = "grafana"
          image = "grafana/grafana:13.4.0"

          env {
            name  = "PROMETHEUS_URL"
            value = var.url_prometheus
          }
          env {
            name  = "LOKI_URL"
            value = var.url_loki
          }
          env {
            name  = "GF_USERS_DEFAULT_LANGUAGE"
            value = "fr-FR"
          }
          env {
            name  = "GF_ANALYTICS_REPORTING_ENABLED"
            value = "false"
          }
          env_from {
            secret_ref {
              name = kubernetes_secret_v1.grafana.metadata[0].name
            }
          }

          port {
            container_port = 3000
          }

          # Au premier démarrage, Grafana prépare sa base : cela peut prendre plusieurs minutes.
          startup_probe {
            http_get {
              path = "/api/health"
              port = 3000
            }
            period_seconds    = 5
            failure_threshold = 72
          }
          readiness_probe {
            http_get {
              path = "/api/health"
              port = 3000
            }
          }
          liveness_probe {
            http_get {
              path = "/api/health"
              port = 3000
            }
            timeout_seconds = 5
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
              memory = "160Mi"
            }
            limits = {
              memory = "384Mi"
            }
          }

          volume_mount {
            name       = "donnees"
            mount_path = "/var/lib/grafana"
          }
          volume_mount {
            name       = "provisioning"
            mount_path = "/etc/grafana/provisioning/datasources/sources.yml"
            sub_path   = "sources.yml"
          }
        }

        volume {
          name = "provisioning"
          config_map {
            name = kubernetes_config_map_v1.provisioning.metadata[0].name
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
