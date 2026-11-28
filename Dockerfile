ARG UI_BUILD_IMAGE=node:22-alpine
FROM ${UI_BUILD_IMAGE} AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN [ -d node_modules ] || npm ci

COPY . .
ARG VITE_BASE_PATH=/ui/
ENV VITE_BASE_PATH=${VITE_BASE_PATH}
ARG VITE_APP_VERSION=0.0.0
ENV VITE_APP_VERSION=${VITE_APP_VERSION}
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.31-alpine-slim

# Keep the runtime image minimal: the slim nginx variant has no dynamic module
# packages (xslt/geoip/image-filter/njs) and does not install curl. Refresh the
# Alpine packages and drop the base packages Tangerine does not use — the chart
# mounts a static config and sets no TZ, so there are no envsubst templates or
# timezone database to keep. Bump ALPINE_UPGRADE_BUST to invalidate the cached
# layer so a rebuild picks up new Alpine security updates.
ARG ALPINE_UPGRADE_BUST=""
USER 0
RUN echo "alpine package refresh: ${ALPINE_UPGRADE_BUST}" \
    && apk upgrade --no-cache \
    && apk del tzdata gettext-envsubst \
    && rm -f /etc/localtime \
    && rm -rf /var/cache/apk/* \
    && rm -f /usr/share/nginx/html/index.html /usr/share/nginx/html/50x.html
USER 101

COPY deploy/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html/ui

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["wget", "-qO-", "http://127.0.0.1:8080/healthz"]
