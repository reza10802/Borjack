# Borjak production Docker deployment

This directory contains the production image build and migration helpers. The root compose.yaml remains for local development and must not be used on the VPS.

## Target layout

- app: Next.js standalone image, rebuilt locally and loaded on the VPS.
- db: PostgreSQL container with the named volume borjak_postgres_data.
- proxy: optional Nginx container, enabled only after checking host Nginx and Certbot renewal.
- /var/borjak-uploads: existing persistent host directory bind-mounted into app.
- .env and .env.docker.production: server-only environment files; never commit them.

## Safety rules

1. Do not stop PM2, host PostgreSQL or host Nginx while staging.
2. Do not run docker compose down -v, docker volume rm, or docker system prune --volumes during migration.
3. Do not delete /var/borjak-uploads.
4. The PostgreSQL image major version must match the current host database major version. Do not use the example postgres:16-bookworm until the host version has been checked.
5. Keep the old host database and PM2 deployment intact until the final cutover has passed validation and a fresh backup has been verified.

## Local build on Windows 11

1. Ensure Docker Desktop is using Linux containers.
2. Switch the local repository to feature/docker-production-stack.
3. Ensure the local .env contains NEXT_PUBLIC_TURNSTILE_SITE_KEY. The build script reads it but never prints it.
4. Run from PowerShell:

```powershell
.\ops\docker\build-release.ps1
```

The script builds linux/amd64, exports an image archive under release/, and writes a SHA256 manifest. It does not upload or deploy anything. It currently blocks release builds unless BORJAK_SHARP_CPU_COMPAT_CONFIRMED=1 is explicitly set.

### Native Sharp build for the production VPS CPU

The production VPS exposes an x86-64-v1 CPU without SSE4.2. Sharp's normal Linux x64 package targets SSE4.2, and the WebAssembly SIMD fallback is also unsuitable for this CPU.

The production Dockerfile now builds the official sharp-libvips v1.3.5 source package (libvips 8.18.8) with `-march=x86-64 -mtune=generic`, rather than the upstream `-march=nehalem` flag. It preserves pkg-config metadata, then compiles Sharp 0.35.5 from source against that custom libvips. The image includes the matching libstdc++ runtime and copies the source-built Sharp addon into the final standalone runtime.

The Docker build runs a PNG-to-WebP smoke test in both the build stage and the final runtime stage. These local checks catch build/linker problems but do not replace testing on the actual VPS CPU.

After loading the image on the VPS, run the exact same conversion in an isolated container before starting the application:

```bash
docker run --rm --network none --entrypoint node borjak:<release-tag> --input-type=module -e "import sharp from 'sharp'; const input = await sharp({create:{width:64,height:64,channels:3,background:{r:220,g:120,b:40}}}).png().toBuffer(); const out = await sharp(input).resize(32,32).webp().toBuffer(); const meta = await sharp(out).metadata(); console.log({sharp:sharp.versions.sharp,vips:sharp.versions.vips,format:meta.format,width:meta.width,height:meta.height});"
```

Only proceed to staging if this command successfully reports Sharp 0.35.5, libvips 8.18.8, WebP output and 32×32 dimensions on the actual VPS CPU. If the custom native build or VPS test fails, stop and use the explicitly documented fallback assessment before choosing an older Sharp version; do not silently deploy the previous image.

## VPS preparation: read-only checks

Run the following on the VPS before creating any new production container:

```bash
echo '===== HOST ====='
uname -m
docker version --format 'Docker server: {{.Server.Version}}'
docker compose version

echo '===== POSTGRESQL ====='
sudo -u postgres psql -XAtqc "SHOW server_version;"
pg_dump --version
sudo -u postgres psql -XAtqc "SHOW data_directory; SHOW listen_addresses;"

echo '===== UPLOAD DIRECTORY ====='
id reza
stat -c '%u:%g %a %n' /var/borjak-uploads

echo '===== NGINX / CERTBOT ====='
sudo nginx -T 2>/dev/null | grep -E 'server_name|proxy_pass|ssl_certificate |client_max_body_size'
sudo certbot certificates 2>/dev/null | grep -E 'Certificate Name|Domains|Expiry Date|Certificate Path|Private Key Path' || true

echo '===== CURRENT SERVICES ====='
systemctl is-active nginx postgresql 2>/dev/null || true
pm2 describe borjack 2>/dev/null | grep -E 'status|script path|exec cwd|restarts' || true
docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'
```

Do not paste any .env content or database passwords. These checks intentionally avoid printing secrets.

## PostgreSQL migration sequence

The database migration is a separate, controlled operation:

1. Take a new custom-format pg_dump backup of the active production database and verify its file size and SHA256.
2. Confirm the original PostgreSQL major version and set POSTGRES_IMAGE in .env.docker.production to the same major version.
3. Create .env.docker.production from .env.docker.production.example on the VPS. Use a new long random hexadecimal password for the Docker database and make DATABASE_URL_DOCKER match it exactly.
4. Start only the new PostgreSQL container. Its named volume is independent of the existing host database.
5. Restore the backup into the new, initially empty Docker database with pg_restore --no-owner --no-acl. Never restore over the live host database.
6. Compare PostgreSQL version, schema/migration state, row counts, users, products and orders before starting the test app.

A first backup can be used to validate the restore while the old site remains live. At cutover, stop writes by stopping the old app, take a final backup, restore that final backup into the Docker database, and then start the Docker app.

## Application staging

The production Compose file publishes the app on 127.0.0.1:3010 by default. The current host Nginx continues to proxy production traffic to port 3000, so staging does not disturb the live site.

After the database has been restored and the production env files are configured:

```bash
docker load -i /root/<release-tag>.tar
docker image inspect borjak:<release-tag> --format '{{.Os}}/{{.Architecture}}'
docker compose --env-file .env.docker.production -f compose.production.yaml up -d db
docker compose --env-file .env.docker.production -f compose.production.yaml up -d app
docker compose --env-file .env.docker.production -f compose.production.yaml ps
curl -fsS http://127.0.0.1:3010/api/health
curl -fsS http://127.0.0.1:3010/api/categories
```

Set BORJAK_IMAGE to the exact loaded image tag and APP_HOST_PORT=3010 until validation is complete. Confirm login, admin, supplier, product pages, static assets and test checkout flows. Test an image upload using a test account and verify the resulting file is written under /var/borjak-uploads.

Before starting the app, verify Sharp inside the image on the actual VPS CPU (this is the decisive compatibility check):

```bash
docker run --rm --network none --entrypoint node borjak:<release-tag> --input-type=module -e "import sharp from 'sharp'; const input = await sharp({create:{width:64,height:64,channels:3,background:{r:220,g:120,b:40}}}).png().toBuffer(); const out = await sharp(input).resize(32,32).webp().toBuffer(); const meta = await sharp(out).metadata(); console.log({format:meta.format,width:meta.width,height:meta.height,versions:sharp.versions});"
```

Replace the tag with the exact loaded image tag. This must output format webp and 32 by 32 dimensions without an Unsupported CPU or Wasm SIMD error. If it fails, do not start the app or cut over traffic.

After the app is running, verify the upload container can write to the mounted folder by testing an image upload with a test account, then check the uploaded file exists under /var/borjak-uploads.

At cutover, take the final database backup, restore it, set APP_HOST_PORT=3000, stop PM2, and start the Docker app. Keep host Nginx running until the Docker app is healthy on port 3000. Rollback remains possible by stopping the Docker app and restarting the previous PM2 deployment.

## Nginx container

The proxy service is behind the Compose edge profile and is intentionally not started during app/database staging. It binds ports 80 and 443 and expects the existing certificate directory at /etc/letsencrypt. Before enabling it:

- verify the certificate's actual paths and SANs;
- configure Certbot renewal to use the webroot at /var/www/certbot;
- arrange an Nginx container reload after successful renewal;
- stop host Nginx only immediately before starting the proxy container.

The included Nginx config raises upload size to 30 MB to match the application's 15 MB standard and 25 MB HEIC image limits.

## Cleanup after stable cutover

Only after a monitored stable period and verified external backups:

- remove the old PM2 process configuration;
- remove old app source/build files from the VPS, but keep the Compose file, .env, .env.docker.production, and deployment documentation/config;
- retain PostgreSQL and uploads volumes;
- keep the previous image tag for rollback.

Never remove the PostgreSQL data volume as part of application cleanup.