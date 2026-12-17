locals {
  sources  = file("${path.module}/provisioning/datasources/sources.yml")
  tableaux = { for f in fileset("${path.module}/tableaux", "*.json") : f => file("${path.module}/tableaux/${f}") }
  liste    = file("${path.module}/provisioning/dashboards/tableaux.yml")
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
  data_wo_revision = 1
}

# Où lire les données, et quels tableaux de bord afficher.
resource "kubernetes_config_map_v1" "provisioning" {
  metadata {
    name      = "provisioning"
    namespace = kubernetes_namespace_v1.grafana.metadata[0].name
  }

  data = {
    "sources.yml"  = local.sources
    "tableaux.yml" = local.liste
  }
}

resource "kubernetes_config_map_v1" "tableaux" {
  metadata {
    name      = "tableaux"
    namespace = kubernetes_namespace_v1.grafana.metadata[0].name
  }

  data = local.tableaux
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
        # Relance le pod quand une source ou un tableau de bord change.
        annotations = {
          "guichet/configuration" = sha256(jsonencode([local.sources, local.liste, local.tableaux]))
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
            name  = "GF_DASHBOARDS_DEFAULT_HOME_DASHBOARD_PATH"
            value = "/etc/tableaux/guichet.json"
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
          volume_mount {
            name       = "provisioning"
            mount_path = "/etc/grafana/provisioning/dashboards/tableaux.yml"
            sub_path   = "tableaux.yml"
          }
          volume_mount {
            name       = "tableaux"
            mount_path = "/etc/tableaux"
          }
        }

        volume {
          name = "provisioning"
          config_map {
            name = kubernetes_config_map_v1.provisioning.metadata[0].name
          }
        }
        volume {
          name = "tableaux"
          config_map {
            name = kubernetes_config_map_v1.tableaux.metadata[0].name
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
