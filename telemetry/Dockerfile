# Tangerine telemetry agent.
#
# In-cluster heartbeat service. It is opt-in: nothing is sent until an
# administrator allows it in the UI.
#
#   tangerine-telemetry agent
#
# The public-ingest collector and its Grafana deployment live in the private
# private collector repository.

# Build wheels in a throwaway stage so pip, setuptools, and any build tooling
# stay out of the runtime image. The builder has no compiler, so a dependency
# without a musllinux wheel fails the build instead of shipping a broken
# artifact from source.
ARG TELEMETRY_BUILD_IMAGE=python:3.15-alpine
FROM ${TELEMETRY_BUILD_IMAGE} AS build

ENV PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_NO_CACHE_DIR=1 \
    PYTHONDONTWRITEBYTECODE=1

WORKDIR /build

COPY pyproject.toml README.md ./
COPY tangerine_telemetry ./tangerine_telemetry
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

RUN adduser -D -u 1000 -h /home/telemetry -s /sbin/nologin telemetry \
    && mkdir -p /data \
    && chown -R telemetry:telemetry /data

USER 1000

EXPOSE 8080

CMD ["tangerine-telemetry", "agent"]
