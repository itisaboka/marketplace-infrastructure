# Marketplace Infrastructure

Учебная DevOps-платформа объявлений, развёрнутая на Rocky Linux с помощью Ansible и Docker Compose.

## Architecture

```text
Client
  |
  v
Nginx :80
  |
  v
FastAPI :8000
  |
  v
PostgreSQL :5432
