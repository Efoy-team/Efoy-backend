# Infrastructure

`infra/` holds deployment configuration and operational support assets, not application code. Put reverse-proxy configuration in `nginx/`, certificate automation in `certbot/`, Redis and LiveKit configuration in their respective folders, operational scripts in `scripts/`, and non-secret environment templates in `env/`. Never commit certificates, real `.env` files, or backup dumps.
