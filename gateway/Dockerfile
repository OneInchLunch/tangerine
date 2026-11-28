# Tangerine SSO gateway.
#
# Terminates OpenID Connect for Tangerine and answers Traefik's forwardAuth
# requests with a base64 JSON identity header that Pulp reads via
# JSONHeaderRemoteAuthentication.
#
#   docker build -f gateway/Dockerfile -t registry.example.com/tangerine-gateway:1.0 gateway

# Build wheels in a throwaway stage so pip, setuptools, and any build tooling
# stay out of the runtime image. The builder has no compiler, so a dependency
# without a musllinux wheel fails the build instead of shipping a broken
# artifact from source.
ARG GATEWAY_BUILD_IMAGE=python:3.15-alpine
FROM ${GATEWAY_BUILD_IMAGE} AS build

ENV PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_NO_CACHE_DIR=1 \
    PYTHONDONTWRITEBYTECODE=1

WORKDIR /build

COPY pyproject.toml README.md ./
COPY tangerine_gateway ./tangerine_gateway
# The build-container image carries /wheelhouse with the third-party wheels.
# The local default has no wheelhouse and installs from the network.
RUN if [ -d /wheelhouse ]; then \
      pip wheel --no-index --find-links /wheelhouse --wheel-dir /wheels .; \
    else \
      pip wheel --wheel-dir /wheels .; \
    fi

FROM python:3.15-alpine

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Refresh the Alpine packages, then install only the prebuilt wheels. Bump
# ALPINE_UPGRADE_BUST to invalidate the cached layer so a rebuild picks up new
# Alpine security updates.
ARG ALPINE_UPGRADE_BUST=""
RUN echo "alpine package refresh: ${ALPINE_UPGRADE_BUST}" \
    && apk upgrade --no-cache \
    && rm -rf /var/cache/apk/*

COPY --from=build /wheels /wheels
RUN pip install --no-index --no-cache-dir --no-compile /wheels/*.whl \
    && rm -rf /wheels \
    && python -m pip uninstall -y pip setuptools wheel \
    && rm -rf /root/.cache

# Operational helper scripts are part of the image contract: they are documented
# for database migration and access-policy bootstrap runs.
COPY scripts ./scripts

RUN adduser -D -u 1000 -h /home/gateway -s /sbin/nologin gateway \
    && mkdir -p /run/tangerine/secrets \
    && chown -R gateway:gateway /run/tangerine

USER 1000

ENV TANGERINE_SECRETS_DIR=/run/tangerine/secrets

EXPOSE 8080

CMD ["uvicorn", "tangerine_gateway.main:app", "--host", "0.0.0.0", "--port", "8080"]
