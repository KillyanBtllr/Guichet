resource "kubernetes_namespace_v1" "tableau" {
  metadata {
    name = "guichet-tableau"
  }
}

resource "kubernetes_service_account_v1" "tableau" {
  metadata {
    name      = "tableau"
    namespace = kubernetes_namespace_v1.tableau.metadata[0].name
  }
}

# Le tableau lit les pods et les nœuds pour afficher leur état.
# Il peut aussi couper et rétablir les quatre services Guichet (nombre d'exemplaires de leur déploiement),
# pour tester le SLO. Rien d'autre : seuls ces quatre déploiements sont nommés.
resource "kubernetes_cluster_role_v1" "tableau" {
  metadata {
    name = "guichet-tableau"
  }

  rule {
    api_groups = [""]
    resources  = ["pods", "nodes"]
    verbs      = ["get", "list", "watch"]
  }

  rule {
    api_groups     = ["apps"]
    resources      = ["deployments"]
    resource_names = ["front", "catalogue", "reservation", "notification"]
    verbs          = ["get", "patch"]
  }
}

resource "kubernetes_cluster_role_binding_v1" "tableau" {
  metadata {
    name = "guichet-tableau"
  }

  role_ref {
    api_group = "rbac.authorization.k8s.io"
    kind      = "ClusterRole"
    name      = kubernetes_cluster_role_v1.tableau.metadata[0].name
  }
  subject {
    kind      = "ServiceAccount"
    name      = kubernetes_service_account_v1.tableau.metadata[0].name
    namespace = kubernetes_namespace_v1.tableau.metadata[0].name
  }
}

# Le code du tableau de bord vient du dépôt (dossier tableau/), monté dans le pod.
# Aucune image à construire ni à publier pour le cluster : le pod utilise l'image officielle Node.js.
resource "kubernetes_config_map_v1" "code" {
  metadata {
    name      = "tableau-code"
    namespace = kubernetes_namespace_v1.tableau.metadata[0].name
  }

  data = {
    "serveur.mjs" = file("${path.module}/../../tableau/serveur.mjs")
    "index.html"  = file("${path.module}/../../tableau/public/index.html")
    "style.css"   = file("${path.module}/../../tableau/public/style.css")
    "app.js"      = file("${path.module}/../../tableau/public/app.js")
  }
}

resource "kubernetes_service_v1" "tableau" {
  metadata {
    name      = "tableau"
    namespace = kubernetes_namespace_v1.tableau.metadata[0].name
  }

  spec {
    type = "NodePort"
    selector = {
      app = "tableau"
    }

    port {
      port      = 3000
      node_port = var.port_public
    }
  }
}

resource "kubernetes_deployment_v1" "tableau" {
  metadata {
    name      = "tableau"
    namespace = kubernetes_namespace_v1.tableau.metadata[0].name
  }

  spec {
    replicas = 1

    selector {
      match_labels = {
        app = "tableau"
      }
    }

    template {
      metadata {
        labels = {
          app = "tableau"
        }
        # Relance le pod quand le code ou la configuration change.
        annotations = {
          "guichet/configuration" = sha256(join("", [
            file("${path.module}/../../tableau/serveur.mjs"),
            file("${path.module}/../../tableau/public/index.html"),
            file("${path.module}/../../tableau/public/style.css"),
            file("${path.module}/../../tableau/public/app.js"),
            var.url_prometheus,
            var.url_loki,
          ]))
        }
      }

      spec {
        service_account_name = kubernetes_service_account_v1.tableau.metadata[0].name

        security_context {
          run_as_non_root = true
          run_as_user     = 1000
          run_as_group    = 1000
          seccomp_profile {
            type = "RuntimeDefault"
          }
        }

        container {
          name              = "tableau"
          image             = "node:24-alpine"
          image_pull_policy = "IfNotPresent"
          working_dir       = "/app"
          command           = ["node", "/app/serveur.mjs"]

          env {
            name  = "PROMETHEUS_URL"
            value = var.url_prometheus
          }
          env {
            name  = "LOKI_URL"
            value = var.url_loki
          }

          port {
            container_port = 3000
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
            initial_delay_seconds = 5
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
              memory = "64Mi"
            }
            limits = {
              memory = "192Mi"
            }
          }

          volume_mount {
            name       = "code"
            mount_path = "/app"
            read_only  = true
          }
        }

        volume {
          name = "code"
          config_map {
            name = kubernetes_config_map_v1.code.metadata[0].name

            items {
              key  = "serveur.mjs"
              path = "serveur.mjs"
            }
            items {
              key  = "index.html"
              path = "public/index.html"
            }
            items {
              key  = "style.css"
              path = "public/style.css"
            }
            items {
              key  = "app.js"
              path = "public/app.js"
            }
          }
        }
      }
    }
  }

  depends_on = [kubernetes_cluster_role_binding_v1.tableau]
}
