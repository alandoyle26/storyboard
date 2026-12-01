# Storyboard render sandbox — untrusted Next.js apps only.
# Non-root user; host runner enforces read-only root FS, CPU/mem/time limits,
# and network policy (npm registry during install; none during app run).
FROM mcr.microsoft.com/playwright:v1.50.1-jammy

ENV DEBIAN_FRONTEND=noninteractive \
    LANG=C.UTF-8 \
    NEXT_TELEMETRY_DISABLED=1 \
    npm_config_ignore_scripts=true \
    NPM_CONFIG_IGNORE_SCRIPTS=true \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

# Tools used by install / start scripts
RUN apt-get update \
  && apt-get install -y --no-install-recommends curl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Non-root sandbox user (uid 1001) — never run app code as root
RUN groupadd --gid 1001 sandbox \
  && useradd --uid 1001 --gid sandbox --create-home --shell /bin/bash sandbox \
  && mkdir -p /work/repo /work/out /work/tmp /opt/storyboard \
  && chown -R sandbox:sandbox /work /opt/storyboard /home/sandbox

COPY --chown=sandbox:sandbox package.json /opt/storyboard/package.json
WORKDIR /opt/storyboard
USER sandbox
RUN npm install --omit=dev --ignore-scripts \
  && npx playwright install chromium

COPY --chown=sandbox:sandbox scripts/ /opt/storyboard/scripts/
COPY --chown=sandbox:sandbox entrypoint.sh /opt/storyboard/entrypoint.sh

WORKDIR /work/repo
ENTRYPOINT ["/opt/storyboard/entrypoint.sh"]
CMD ["help"]
