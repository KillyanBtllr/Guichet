# Image publiée sur GHCR par GitHub Actions. Terraform utilise son empreinte, qui change à chaque publication :
# un simple « terraform apply » suffit donc pour déployer la dernière version.

locals {
  depot_image = "killyanbtllr/guichet-notification"
  image       = "ghcr.io/${local.depot_image}@${data.http.image.response_headers["Docker-Content-Digest"]}"
}

# Jeton de lecture anonyme : l'image est publique.
data "http" "jeton" {
  url = "https://ghcr.io/token?scope=repository:${local.depot_image}:pull"
}

data "http" "image" {
  url    = "https://ghcr.io/v2/${local.depot_image}/manifests/${var.version_image}"
  method = "HEAD"

  request_headers = {
    Accept        = "application/vnd.oci.image.index.v1+json"
    Authorization = "Bearer ${jsondecode(data.http.jeton.response_body).token}"
  }

  lifecycle {
    postcondition {
      condition     = self.status_code == 200
      error_message = "L'image ${local.depot_image}:${var.version_image} est introuvable sur GHCR."
    }
  }
}
