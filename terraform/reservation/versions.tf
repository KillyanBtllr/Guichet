terraform {
  required_version = ">= 1.11"

  required_providers {
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 3.6"
    }
    http = {
      source  = "hashicorp/http"
      version = "~> 3.5"
    }
  }

  # L'état est gardé dans le cluster (secret « tfstate-default-guichet-reservation »), pas sur le PC.
  backend "kubernetes" {
    secret_suffix = "guichet-reservation"
    namespace     = "default"
    config_path   = "~/.kube/vagrant-config"
  }
}

provider "kubernetes" {
  config_path = var.kubeconfig
}
