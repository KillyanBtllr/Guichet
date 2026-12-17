# Loki ne va pas chercher les logs : c'est Grafana Alloy qui les lit et les lui apporte.

resource "kubernetes_namespace_v1" "alloy" {
  metadata {
    name = "guichet-alloy"
  }
}

resource "kubernetes_service_account_v1" "alloy" {
  metadata {
    name      = "alloy"
    namespace = kubernetes_namespace_v1.alloy.metadata[0].name
  }
}

resource "kubernetes_cluster_role_v1" "alloy" {
  metadata {
    name = "guichet-alloy"
  }

  rule {
    api_groups = [""]
    resources  = ["pods", "pods/log"]
    verbs      = ["get", "list", "watch"]
  }
}

resource "kubernetes_cluster_role_binding_v1" "alloy" {
  metadata {
    name = "guichet-alloy"
  }

  role_ref {
    api_group = "rbac.authorization.k8s.io"
    kind      = "ClusterRole"
    name      = kubernetes_cluster_role_v1.alloy.metadata[0].name
  }
  subject {
    kind      = "ServiceAccount"
    name      = kubernetes_service_account_v1.alloy.metadata[0].name
    namespace = kubernetes_namespace_v1.alloy.metadata[0].name
  }
}

resource "kubernetes_config_map_v1" "alloy" {
  metadata {
    name      = "alloy"
    namespace = kubernetes_namespace_v1.alloy.metadata[0].name
  }

  data = {
    "config.alloy" = file("${path.module}/config.alloy")
  }
}

resource "kubernetes_deployment_v1" "alloy" {
  metadata {
    name      = "alloy"
    namespace = kubernetes_namespace_v1.alloy.metadata[0].name
  }

  spec {
    # Un seul exemplaire lit tout le cluster : deux feraient le même travail en double.
    replicas = 1
    strategy {
      type = "Recreate"
    }

    selector {
      match_labels = {
        app = "alloy"
      }
    }

    template {
      metadata {
        labels = {
          app = "alloy"
        }
        # Relance le pod quand la configuration change.
        annotations = {
          "guichet/configuration" = sha256(file("${path.module}/config.alloy"))
        }
      }

      spec {
        service_account_name = kubernetes_service_account_v1.alloy.metadata[0].name

        security_context {
          run_as_non_root = true
          run_as_user     = 473
          run_as_group    = 473
          fs_group        = 473
          seccomp_profile {
            type = "RuntimeDefault"
          }
        }

        container {
          name  = "alloy"
          image = "grafana/alloy:v1.23.0"
          args = [
            "run", "/etc/alloy/config.alloy",
            "--storage.path=/var/lib/alloy/data",
            "--server.http.listen-addr=0.0.0.0:12345",
            "--disable-reporting",
          ]

          env {
            name  = "LOKI_URL"
            value = var.url_loki
          }

          port {
            container_port = 12345
          }

          readiness_probe {
            http_get {
              path = "/-/ready"
              port = 12345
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
              cpu    = "30m"
              memory = "96Mi"
            }
            limits = {
              memory = "224Mi"
            }
          }

          volume_mount {
            name       = "configuration"
            mount_path = "/etc/alloy"
          }
          volume_mount {
            name       = "positions"
            mount_path = "/var/lib/alloy/data"
          }
        }

        volume {
          name = "configuration"
          config_map {
            name = kubernetes_config_map_v1.alloy.metadata[0].name
          }
        }
        # Si ce dossier se vide, les logs sont relus depuis le début : Loki écarte les lignes déjà reçues.
        volume {
          name = "positions"
          empty_dir {}
        }
      }
    }
  }

  depends_on = [kubernetes_cluster_role_binding_v1.alloy]
}
