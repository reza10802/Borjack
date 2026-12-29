
# Build libvips for the VPS x86-64-v1 CPU. The upstream sharp-libvips
# Dockerfile uses -march=nehalem (SSE4.2); this build uses the x86-64 baseline.
FROM rockylinux/rockylinux:9-ubi-init AS sharp-libvips-builder

ENV \
  RUSTUP_HOME="/usr/local/rustup" \
  CARGO_HOME="/usr/local/cargo" \
  PATH="/usr/local/cargo/bin:/opt/rh/gcc-toolset-15/root/usr/bin:$PATH"

# Use Rocky Linux 9: its supported Expat runtime matches the Python 3.12 build.
# No official Iranian Rocky mirror is currently listed; use Rocky MirrorManager
# rather than hard-coding an incomplete regional mirror path.
RUN \
  dnf install -y --setopt=tsflags=nodocs dnf-plugins-core && \
  dnf config-manager --set-enabled crb && \
  dnf install -y --setopt=tsflags=nodocs \
    autoconf automake bzip2 cmake curl-devel findutils \
    gcc-toolset-15-gcc gcc-toolset-15-gcc-c++ gettext git gperf jq make nasm \
    openssl-devel patch pkgconf python3.12-pip tar xz \
    && \
  curl https://sh.rustup.rs -sSf | sh -s -- -y \
    --no-modify-path --profile minimal --default-toolchain nightly-2026-12-29 && \
  cargo install cargo-c --locked && \
  pip3.12 install --disable-pip-version-check --retries 3 --timeout 60 \
    --index-url https://mirror-pypi.runflare.com/simple meson ninja

RUN git clone --depth 1 --branch v1.3.5 https://github.com/lovell/sharp-libvips.git /packaging

# Preserve pkg-config metadata in the build artifact for Sharp's native build.
RUN python3.12 - <<'PY'
from pathlib import Path

path = Path("/packaging/build/posix.sh")
content = path.read_text()

cleanup = "rm -rf ${TARGET}/lib/{pkgconfig,.libs,*.la,cmake}"
replacement = (
    "mkdir -p ${TARGET}/pkgconfig && "
    "cp -a ${TARGET}/lib/pkgconfig/. ${TARGET}/pkgconfig/ && "
    + cleanup
)
if content.count(cleanup) != 1:
    raise SystemExit("Expected libvips pkg-config cleanup command was not found exactly once.")
content = content.replace(cleanup, replacement, 1)

# Keep the official libwebp release archive: sharp-libvips expects its
# generated configure script, which is not present in the GitHub source snapshot.
webp_release = "$CURL https://storage.googleapis.com/downloads.webmproject.org/releases/webp/libwebp-${VERSION_WEBP}.tar.gz"
if content.count(webp_release) != 1:
    raise SystemExit("Expected official libwebp release download was not found exactly once.")

# Make failed HTTP downloads and failed archive pipelines stop with a useful error.
pipefail_line = "set -e\n"
if content.count(pipefail_line) != 1:
    raise SystemExit("Expected sharp-libvips set -e line was not found exactly once.")
content = content.replace(pipefail_line, "set -e\nset -o pipefail\n", 1)
curl_line = 'CURL="curl --silent --location --retry 3 --retry-max-time 30"'
if content.count(curl_line) != 1:
    raise SystemExit("Expected sharp-libvips curl options were not found exactly once.")
content = content.replace(
    curl_line,
    'CURL="curl --silent --show-error --fail --location --retry 3 --retry-max-time 30"',
    1
)

lines = content.splitlines(keepends=True)
tar_start = next(i for i, line in enumerate(lines) if line.startswith("tar chzf "))
lib_line = next(
    i for i in range(tar_start, min(tar_start + 10, len(lines)))
    if lines[i].strip().startswith("lib ")
)
lines.insert(lib_line + 1, lines[lib_line].replace("lib", "pkgconfig", 1))
content = "".join(lines)

path.write_text(content)
PY

ENV \
  PKG_CONFIG="x86_64-linux-gnu-pkgconf --static" \
  PLATFORM="linux-x64" \
  CHOST="x86_64-redhat-linux" \
  FLAGS="-D_GLIBCXX_USE_CXX11_ABI=1 -march=x86-64 -mtune=generic" \
  RUSTFLAGS="-Zlocation-detail=none -Zfmt-debug=none" \
  MESON="--cross-file=/root/meson.ini"

# Fail early if the selected GCC/libstdc++ toolchain cannot emit the C++11 ABI.
RUN printf '%s\\n' '#include <string>' 'std::string borjak_abi_probe(std::string value) { return value; }' > /tmp/borjak-abi.cc && \
    c++ -std=c++17 -D_GLIBCXX_USE_CXX11_ABI=1 -fPIC -shared /tmp/borjak-abi.cc -o /tmp/borjak-abi.so && \
    readelf -Ws /tmp/borjak-abi.so | c++filt | grep -qF 'std::__cxx11::basic_string' && \
    rm -f /tmp/borjak-abi.cc /tmp/borjak-abi.so

RUN cp /packaging/platforms/linux-x64/Toolchain.cmake /root/Toolchain.cmake && \
    cp /packaging/platforms/linux-x64/meson.ini /root/meson.ini && \
    cp /packaging/platforms/linux-x64/x86_64-linux-gnu-pkgconf /usr/bin/x86_64-linux-gnu-pkgconf && \
    /packaging/build/posix.sh

# The upstream libvips build uses GCC 15; include its C++ runtime in the final image.
RUN mkdir -p /compat/lib && \
    cp -L /opt/rh/gcc-toolset-15/root/usr/lib64/libstdc++.so.6 /compat/lib/libstdc++.so.6 && \
    test -s /compat/lib/libstdc++.so.6

FROM node:22-bookworm-slim AS base

ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}

# Bootstrap the CA bundle from an official Iranian Debian mirror over HTTP.
# APT still verifies the signed Debian InRelease metadata and package hashes.
RUN printf '%s\n' \
      'Types: deb' \
      'URIs: http://mirror.famaserver.com/debian/' \
      'Suites: bookworm bookworm-updates' \
      'Components: main' \
      'Signed-By: /usr/share/keyrings/debian-archive-keyring.gpg' \
      > /etc/apt/sources.list.d/debian.sources \
    && apt-get update -y \
    && apt-get install -y --no-install-recommends ca-certificates \
    && printf '%s\n' \
      'Types: deb' \
      'URIs: http://mirror.famaserver.com/debian/' \
      'Suites: bookworm bookworm-updates' \
      'Components: main' \
      'Signed-By: /usr/share/keyrings/debian-archive-keyring.gpg' \
      '' \
      'Types: deb' \
      'URIs: https://security.debian.org/debian-security/' \
      'Suites: bookworm-security' \
      'Components: main' \
      'Signed-By: /usr/share/keyrings/debian-archive-keyring.gpg' \
      > /etc/apt/sources.list.d/debian.sources \
    && apt-get update -y \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

FROM base AS deps

RUN npm install --global npm@11.16.0 \
    --registry=https://package-mirror.liara.ir/repository/npm/ \
    && npm --version

COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./

ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"

RUN --mount=type=cache,target=/root/.npm npm ci --registry=https://package-mirror.liara.ir/repository/npm/

FROM base AS builder

RUN apt-get update -y \
    && apt-get install -y --no-install-recommends build-essential python3 pkg-config \
    && rm -rf /var/lib/apt/lists/*

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN mkdir -p /opt/vips/lib

COPY --from=sharp-libvips-builder /packaging/sharp-libvips-linux-x64.tar.gz /tmp/sharp-libvips-linux-x64.tar.gz
COPY --from=sharp-libvips-builder /compat/lib/libstdc++.so.6 /opt/vips/lib/libstdc++.so.6

RUN mkdir -p /opt/vips \
    && tar -xzf /tmp/sharp-libvips-linux-x64.tar.gz -C /opt/vips \
    && rm /tmp/sharp-libvips-linux-x64.tar.gz \
    && sed -i 's|^prefix=/target$|prefix=/opt/vips|' /opt/vips/pkgconfig/*.pc \
    && test "$(PKG_CONFIG_PATH=/opt/vips/pkgconfig pkg-config --modversion vips-cpp)" = "8.18.8"

ENV PKG_CONFIG_PATH="/opt/vips/pkgconfig"
ENV LD_LIBRARY_PATH="/opt/vips/lib"
ENV SHARP_FORCE_GLOBAL_LIBVIPS=1
ENV CFLAGS="-march=x86-64 -mtune=generic"
ENV CXXFLAGS="-march=x86-64 -mtune=generic"

# Sharp 0.35.x requires node-addon-api and node-gyp for its documented source build.
RUN npm install --no-save --package-lock=false --ignore-scripts \
      node-addon-api@8.9.2 node-gyp@12.4.0 \
      --registry=https://package-mirror.liara.ir/repository/npm/ \
    && npm explore sharp -- npm run build \
    && node ops/docker/smoke-sharp-native.mjs

ARG NEXT_PUBLIC_SITE_URL=https://borjak.site
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY

ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=${NEXT_PUBLIC_TURNSTILE_SITE_KEY}
ENV NEXT_TELEMETRY_DISABLED=1

RUN npx prisma generate
RUN JWT_SECRET="docker-build-only-not-a-real-secret-change-at-runtime" npm run build

FROM base AS runner

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME="0.0.0.0"
ENV PORT=3000
ENV UPLOAD_DIR="/var/borjak-uploads"
ENV LD_LIBRARY_PATH="/opt/vips/lib"

RUN mkdir -p /var/borjak-uploads \
    && chown node:node /var/borjak-uploads \
    && mkdir -p /opt/vips

COPY --from=builder --chown=node:node /opt/vips /opt/vips
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/src/generated/prisma ./src/generated/prisma
# Next output tracing may omit the custom source-built binary, so copy Sharp explicitly.
COPY --from=builder --chown=node:node /app/node_modules/sharp ./node_modules/sharp
COPY --from=builder --chown=node:node /app/node_modules/@img/colour ./node_modules/@img/colour
COPY --from=builder --chown=node:node /app/node_modules/detect-libc ./node_modules/detect-libc
COPY --from=builder --chown=node:node /app/node_modules/semver ./node_modules/semver

USER node

# Exercise the exact final runtime filesystem and shared libraries during build.
RUN node --input-type=module -e "import sharp from 'sharp'; const input = await sharp({create:{width:64,height:64,channels:3,background:{r:220,g:120,b:40}}}).png().toBuffer(); const out = await sharp(input).resize(32,32).webp().toBuffer(); const meta = await sharp(out).metadata(); if(meta.format !== 'webp' || meta.width !== 32 || meta.height !== 32) process.exit(1); console.log({sharp:sharp.versions.sharp,vips:sharp.versions.vips,format:meta.format,width:meta.width,height:meta.height});"

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=90s --retries=5 \
    CMD node -e "fetch('http://127.0.0.1:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
