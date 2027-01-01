# syntax=docker/dockerfile:1
# ---------------------------------------------------------------------------
# Stage "solver": Rust toolchain builds the CFOP solver to WebAssembly.
# Only `pkg/` (glue JS, .wasm, .d.ts) leaves this stage.
# ---------------------------------------------------------------------------
FROM rust:1.97-slim-bookworm AS solver

RUN rustup target add wasm32-unknown-unknown

# Tool versions are pinned; wasm-bindgen-cli must match the wasm-bindgen
# crate in packages/solver/Cargo.lock. Both tools come from their release
# binaries (checksum verified by ADD) instead of `cargo install`: compiling
# them takes several minutes, so a build without layer cache could run past
# the build time limit of the hosting plan.
ARG WASM_PACK_VERSION=0.15.1
ADD --checksum=sha256:410101009739b9d01c7d5affaaad6e9c9a24b4cba6791a4805db8e89b9bf7af2 \
  https://github.com/wasm-bindgen/wasm-pack/releases/download/v${WASM_PACK_VERSION}/wasm-pack-v${WASM_PACK_VERSION}-x86_64-unknown-linux-musl.tar.gz \
  /tmp/wasm-pack.tar.gz
ARG WASM_BINDGEN_VERSION=0.2.130
ADD --checksum=sha256:9687f3bb551b9f66f37ed32a40d7913a00f7962db653054e56857bc306c3227f \
  https://github.com/wasm-bindgen/wasm-bindgen/releases/download/${WASM_BINDGEN_VERSION}/wasm-bindgen-${WASM_BINDGEN_VERSION}-x86_64-unknown-linux-musl.tar.gz \
  /tmp/wasm-bindgen.tar.gz
RUN tar -xzf /tmp/wasm-pack.tar.gz -C /usr/local/cargo/bin --strip-components=1 \
    wasm-pack-v${WASM_PACK_VERSION}-x86_64-unknown-linux-musl/wasm-pack \
  && tar -xzf /tmp/wasm-bindgen.tar.gz -C /usr/local/cargo/bin --strip-components=1 \
    wasm-bindgen-${WASM_BINDGEN_VERSION}-x86_64-unknown-linux-musl/wasm-bindgen \
  && rm /tmp/wasm-pack.tar.gz /tmp/wasm-bindgen.tar.gz \
  && wasm-pack --version && wasm-bindgen --version

WORKDIR /app/packages/solver

# Dependencies first: a source change does not re-download crates.
COPY packages/solver/Cargo.toml packages/solver/Cargo.lock ./
COPY packages/solver/cube-core/Cargo.toml cube-core/Cargo.toml
COPY packages/solver/cfop/Cargo.toml cfop/Cargo.toml
COPY packages/solver/big-cube/Cargo.toml big-cube/Cargo.toml
COPY packages/solver/solver-wasm/Cargo.toml solver-wasm/Cargo.toml
RUN mkdir -p cube-core/src cfop/src big-cube/src solver-wasm/src \
  && touch cube-core/src/lib.rs cfop/src/lib.rs big-cube/src/lib.rs solver-wasm/src/lib.rs \
  && cargo fetch --locked --target wasm32-unknown-unknown

COPY packages/solver ./
# The cache mounts keep the cargo registry and build directory between
# builds; the artifact is copied out of the cache into the image layer.
RUN --mount=type=cache,id=s/eb7ab89b-d1f4-4cd1-a08c-40976b5b2ae9-/usr/local/cargo/registry,target=/usr/local/cargo/registry \
  --mount=type=cache,id=s/eb7ab89b-d1f4-4cd1-a08c-40976b5b2ae9-/app/packages/solver/target,target=/app/packages/solver/target \
  wasm-pack build solver-wasm --target web --release --out-dir pkg --no-pack

# wasm-opt comes from a pinned Binaryen release (checksum verified by ADD), not
# from apt: Debian bookworm ships Binaryen 108, which breaks the externref table
# that wasm-bindgen 0.2.130 emits. CI uses the same version and flags
# (.github/workflows/ci.yml, scripts/build-solver.mjs).
ARG BINARYEN_VERSION=133
ADD --checksum=sha256:2dc9c7813f5375db93d96ead4b78222fcc3e2677bbb832297af4797782a37489 \
  https://github.com/WebAssembly/binaryen/releases/download/version_${BINARYEN_VERSION}/binaryen-version_${BINARYEN_VERSION}-x86_64-linux.tar.gz \
  /tmp/binaryen.tar.gz
RUN tar -xzf /tmp/binaryen.tar.gz -C /opt \
  && /opt/binaryen-version_${BINARYEN_VERSION}/bin/wasm-opt -Os \
    --enable-bulk-memory --enable-nontrapping-float-to-int --enable-sign-ext --enable-mutable-globals \
    solver-wasm/pkg/solver_wasm_bg.wasm -o solver-wasm/pkg/solver_wasm_bg.wasm \
  && rm -rf /tmp/binaryen.tar.gz /opt/binaryen-version_${BINARYEN_VERSION}

# ---------------------------------------------------------------------------
# Stage "build": Node dependencies and the web build, discarded afterwards.
# ---------------------------------------------------------------------------
FROM node:22-bookworm-slim AS build

WORKDIR /app

# pnpm is pinned to the version the lockfile was written with.
RUN corepack enable && corepack prepare pnpm@10.34.5 --activate

# Dependencies first, so a source change does not reinstall them.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=s/eb7ab89b-d1f4-4cd1-a08c-40976b5b2ae9-/root/.local/share/pnpm/store,target=/root/.local/share/pnpm/store \
  pnpm install --frozen-lockfile

# Vite nhúng biến VITE_* vào bundle lúc build; Railway chỉ chuyển biến dịch vụ
# vào build khi Dockerfile khai báo ARG tương ứng (thiếu thì nút đăng nhập
# Google/Facebook bị vô hiệu hóa vì client_id/app_id rỗng).
ARG VITE_GOOGLE_CLIENT_ID
ARG VITE_FACEBOOK_APP_ID
ARG VITE_SITE_URL
ARG VITE_SENTRY_DSN
ARG VITE_UMAMI_SRC
ARG VITE_UMAMI_WEBSITE_ID
ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID \
    VITE_FACEBOOK_APP_ID=$VITE_FACEBOOK_APP_ID \
    VITE_SITE_URL=$VITE_SITE_URL \
    VITE_SENTRY_DSN=$VITE_SENTRY_DSN \
    VITE_UMAMI_SRC=$VITE_UMAMI_SRC \
    VITE_UMAMI_WEBSITE_ID=$VITE_UMAMI_WEBSITE_ID

COPY . .
COPY --from=solver /app/packages/solver/solver-wasm/pkg ./packages/solver/solver-wasm/pkg
# `pnpm build` kiểm tra dist có đủ worker và .wasm của bộ giải
# (scripts/verify-solver-dist.mjs), nên image thiếu bộ giải không thể build.
RUN pnpm build

# ---------------------------------------------------------------------------
# Stage "runtime": production dependencies and dist/ only, no toolchain.
# ---------------------------------------------------------------------------
FROM node:22-bookworm-slim

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.34.5 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod

# Only the build products travel into the runtime image. `.dockerignore`
# keeps every .env file and the git history out, so secrets stay with the
# deployment platform and reach the server as environment variables.
COPY --from=build /app/dist ./dist
# start.mjs runs the migrations, then the server (railway.json startCommand).
COPY drizzle ./drizzle
COPY scripts/migrate.mjs ./scripts/migrate.mjs
COPY scripts/start.mjs ./scripts/start.mjs

ENV NODE_ENV=production
ENV PORT=3000
# Gói Free tính tiền theo RAM: giới hạn heap để Node dọn rác sớm, và bớt vùng cấp phát của glibc.
ENV NODE_OPTIONS="--max-old-space-size=256 --max-semi-space-size=8"
ENV MALLOC_ARENA_MAX=2
EXPOSE 3000

# The web server answers /_app/health with its process status.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/_app/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# The server only reads its files, so an unprivileged user is enough.
USER node

CMD ["node", "dist/index.js"]
