# syntax=docker/dockerfile:1

# The SDK image must match global.json exactly: the floating sdk:10.0 tag moves to
# newer feature bands (e.g. 10.0.4xx), which global.json rejects. CI passes the
# version read from global.json; this default only applies to a local build.
ARG DOTNET_SDK_VERSION=10.0.404

# ---- Build stage: compile backend (dotnet) + frontend (yarn) from source ----
FROM mcr.microsoft.com/dotnet/sdk:${DOTNET_SDK_VERSION} AS build

# Node 24 + Yarn 1.x for the frontend build (versions from package.json "volta")
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates gnupg \
 && curl -fsSL https://deb.nodesource.com/setup_24.x | bash - \
 && apt-get install -y --no-install-recommends nodejs \
 && npm install -g yarn@1.22.22 \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /src
COPY . .

# Backend -> /src/_output/net10.0 (framework-dependent, portable)
RUN dotnet build src/Sonarr.sln -c Release --nologo

# Frontend -> /src/_output/UI
RUN yarn install --frozen-lockfile \
 && yarn build

# Assemble the runtime layout: binaries in bin/, UI in bin/UI (a Release build
# serves it from there; only Debug builds look in ../UI)
RUN mkdir -p /app/bin \
 && cp -r /src/_output/net10.0/. /app/bin/ \
 && rm -rf /app/bin/UI \
 && mkdir -p /app/bin/UI \
 && cp -r /src/_output/UI/. /app/bin/UI/

# ---- Runtime stage ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime

# Native deps Sonarr expects at runtime
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      libicu-dev libssl-dev mediainfo sqlite3 ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY --from=build /app /app

ENV XDG_CONFIG_HOME=/config \
    DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=false
VOLUME ["/config", "/tv", "/downloads"]
EXPOSE 8989

# Sonarr's data (config.xml, DB, logs) lives in /config; UI resolves to /app/bin/UI
ENTRYPOINT ["dotnet", "/app/bin/Sonarr.Console.dll", "-nobrowser", "-data=/config"]
