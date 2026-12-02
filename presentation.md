# TrackAsap DevOps — Live Presentation Pitch & Fault-Injection Demo Script

> **Speaker Flow:** Intro to TrackAsap → The Pain of Manual Operations → Automated DevOps Stack (Terraform, Docker, Ansible, Puppet, Prometheus, Grafana, Nagios, CI) → Live Code/Traffic Injection, Fault Failure, Checkpoint Retention & Auto-Recovery Demo.

---

## Act 1: Pitch — What Is TrackAsap? (1–2 min)

**Speaker Script:**
> "Hi everyone. Before diving into DevOps, here is what we are actually running in production: **TrackAsap** — an AI-powered technical interview & coding preparation platform.
>
> Instead of a static CRUD site, TrackAsap runs multiple moving parts together:
> - A **React + Vite SPA** behind **Nginx**,
> - A **Node.js 20 / Express API** handling an 11-kingdom gamified DSA roadmap, sandboxed online judge, 75-day habit/physique analytics, and micro-batched telemetry,
> - **Redis** for low-latency cache-aside queries,
> - **MongoDB / Azure Cosmos DB** for primary persistence,
> - Plus an interactive **Architecture Lab (`learn`)** and **LiveKit + Python AI Voice Interviewer**.
>
> Managing all of this across local and cloud servers is what turned this from a software project into a real DevOps engineering challenge."

---

## Act 2: The Problem — Doing Everything Manually Was a "Heck of a Job" (1–2 min)

**Speaker Script:**
> "Initially, deploying and maintaining TrackAsap manually was painful and fragile:
> 1. **Manual Server Setup:** SSH-ing into VMs, installing Node, Nginx, and firewall rules by hand—every server became a 'snowflake' that took hours to rebuild if something broke.
> 2. **Proxy & Container Traps:** A single trailing `/` in Nginx `proxy_pass` broke every `/api/*` route. Missing health ordering caused Express to start before Redis was ready.
> 3. **Silent Failures:** If Redis disconnected, event-loop lag spiked, or an API crashed at 2 AM, nobody knew until a user complained.
> 4. **Configuration Drift:** One quick manual edit on Nginx or Docker logs wasn't saved in Git and got wiped on the next server rebuild.
> 5. **Risky Updates:** Restarting the server directly dropped active requests with zero health verification.
>
> So I asked: *How do we eliminate every manual step so TrackAsap builds, configures, guards, and monitors itself from code?*"

---

## Act 3: How I Automated TrackAsap with DevOps Tools (2–3 min)

**Transition Line:**
> "Now TrackAsap isn't just an application—**it is powered end-to-end by an automated DevOps & Configuration Management pipeline:**"

| Layer | Tool | What It Automates in TrackAsap |
| :--- | :--- | :--- |
| **1. IaC Provisioning** | **Terraform** (`devops/terraform/`) | Declaratively provisions cloud EC2/VMs (`t3.micro` 1 GB), Security Groups (`22, 80, 443, 5666`), SSH key pairs, and auto-generates Ansible inventory (`hosts.generated.ini`). |
| **2. Containerization** | **Docker + Compose** (`docker-compose.yml`, `docker-compose.monitoring.yml`) | Multi-stage `node:20-alpine` → `nginx:1.25-alpine` builds, `redis:7-alpine`, health-ordered startup (`condition: service_healthy`), and isolated `trackasap-net` DNS. |
| **3. Push CMS & Rolling Deploys** | **Ansible** (`devops/ansible/`) | Agentless SSH playbooks: `site.yml` / `aws_1gb_site.yml` configure 2 GB swap, PM2 (`512MB` cap), Nginx, NRPE, and Nagios; `deploy.yml` / `aws_deploy.yml` run `serial: 1` rolling deploys gated on `GET /api/health/deep`. |
| **4. Pull CMS / Drift Guard** | **Puppet + Hiera** (`devops/puppet/`) | Separates config data (`common.yaml`) from code (`site.pp`), locks Docker log limits (`50m × 3`), restricts `/metrics` IP access in Nginx, and self-heals manual config drift (`notify => Service`). |
| **5. Metrics & Dashboards** | **Prometheus + Grafana** (`:9090`, `:3001`) | Express exposes `/metrics` (normalized routes, latency histogram, `.unref()` event-loop lag, DB/Redis status). Prometheus scrapes every 15s & evaluates 6 alert rules; Grafana auto-provisions an 8-panel dashboard. |
| **6. Active Health Probing** | **Nagios Core + NRPE** (`:8085`) | Actively probes ports/HTTP and runs custom plugin `check_trackasap_health.sh` (`OK=0`, `WARNING=1`, `CRITICAL=2`) with perfdata. |
| **7. CI Verification Gate** | **GitHub Actions + `verify_devops.py`** | Every push runs 35 backend Jest specs, 14 frontend Vitest specs + Vite build, and 49 automated YAML/JSON/HCL/Puppet/Nagios/Compose checks. |

**Speaker Transition to Live Demo:**
> "That's the architecture on slides—now let's prove **TrackAsap is powered by these tools live**, including live traffic/config injection, real fault failures, checkpoint retention, and auto-recovery."

---

## Act 4: Live Interactive Demo Script (6–8 min)

### Pre-Demo Check (Run Before Stepping Up)
Make sure these **5 Browser Tabs** + **1 PowerShell Window** + **Docker Desktop GUI** are open:
1. **TrackAsap App (Nginx Proxy):** `http://localhost:3000`
2. **Backend Deep Health & Metrics:** `http://localhost:5000/api/health/deep` (and `/metrics`)
3. **Prometheus Targets & Alerts:** `http://localhost:9090/targets` & `http://localhost:9090/alerts`
4. **Grafana Dashboard (`admin` / `trackasap_admin`):** `http://localhost:3001/d/trackasap-overview` *(set refresh to `5s`)*
5. **Nagios Core (`nagiosadmin` / `trackasap_nagios`):** `http://localhost:8085/nagios/` → **Services**

---

### Demo 1: Container Topology & Live Code/Telemetry Injection (1.5 min)
**Show:** Docker Desktop GUI (**8 healthy containers**), then PowerShell:
```powershell
# 1. Show all 8 containers & healthchecks live
docker ps --filter "name=trackasap-" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"

# 2. Prove Nginx reverse-proxy routes /api/* into Backend container
(Invoke-WebRequest -UseBasicParsing http://localhost:3000/api/health/deep).Content
```
**Live Traffic / Metrics Injection:**
> "Watch Grafana's HTTP Request Rate and Prometheus `/metrics` as I inject a live traffic burst through the Nginx reverse proxy:"
```powershell
1..50 | ForEach-Object { Invoke-WebRequest -UseBasicParsing http://localhost:3000/api/health | Out-Null }
```
- Point at **Grafana (`:3001`)**: RPS curve jumps immediately; P95/P50 latency updates live.
- Point at **`http://localhost:5000/metrics`**: `trackasap_http_requests_total` counter incremented with normalized routes.

---

### Demo 2: Live Code / Config Validation Injection — CMS & IaC Gate (1.5 min)
> "Before any config touches production, our pipeline validates Terraform, Ansible, Puppet, Nagios, and Docker Compose locally and in GitHub Actions:"
```powershell
# Run full DevOps multi-linter (YAML, JSON, Nagios CFG, Puppet PP, Terraform HCL, Compose)
python s:\Workplace\TrackAsap\devops\scripts\verify_devops.py
```
*(If time permits, also show `ansible-playbook` + `puppet parser validate` or `nagios -v` inside the running container:)*
```powershell
docker exec trackasap-nagios /opt/nagios/bin/nagios -v /opt/nagios/etc/nagios.cfg | Select-Object -Last 6
```

---

### Demo 3: Live Fault Failure #1 — Fail-Open Redis Degradation (2 min)
> "Now let's break something on purpose. What happens if our Redis cache container freezes or goes down in production? Most apps crash—TrackAsap is engineered to **fail open** to MongoDB while immediately alerting SREs."

```powershell
# Inject Fault 1: Freeze Redis container live
docker pause trackasap-redis
```
1. **API Proof:** Refresh `http://localhost:5000/api/health/deep` → **`"status": "degraded"`**, **`"redis": {"connected": false}`**, yet **`http://localhost:3000` still loads**!
2. **Grafana (`:3001`):** **Redis Cache Status** panel flips orange **`FAIL-OPEN`**.
3. **Nagios (`:8085`):** Click **Services → `Backend Deep Dependency Health` → Re-schedule the next check of this service** → status flips to yellow **`WARNING - Redis degraded/unreachable; cache failing open`**.
4. **Prometheus (`:9090/alerts`):** `TrackAsapRedisDisconnected` begins pending/firing.

**Restore:**
```powershell
docker unpause trackasap-redis
```
- Re-schedule Nagios check → flips straight back to green **`OK`**; Grafana turns green **`READY`**.

---

### Demo 4: Live Fault Failure #2 — Total Service Outage & Health Recovery (1.5 min)
> "Now what if the Express Backend container completely crashes?"

```powershell
# Inject Fault 2: Kill the Backend API container
docker stop trackasap-backend
```
1. **Nagios (`:8085`):** Re-schedule `Backend Liveness Check` or `Backend Deep Dependency Health` → turns red **`CRITICAL - Backend unreachable`**.
2. **Prometheus (`:9090/targets` & `/alerts`):** `trackasap-backend` target turns red **`DOWN`** and `TrackAsapBackendDown` fires.

**Recover:**
```powershell
docker start trackasap-backend
```
- Show Docker running the built-in `HEALTHCHECK` (`starting` → `healthy`), Nginx automatically resuming `/api/*` routing, and Nagios/Prometheus returning green **`UP` / `OK`**.

---

### Demo 5: Checkpoint Retention & Persistent Volumes (1.5 min)
> "Finally, what happens to our monitoring history, Grafana dashboards, and Redis cache when containers restart? Do we lose checkpoints and historical metrics? **No**—because named Docker volumes and GitOps provisioning preserve state across restarts."

```powershell
# 1. Inspect persistent named volumes retaining TSDB metrics, dashboards, and Redis AOF state
docker volume ls --filter "name=trackasap"

# 2. Restart Prometheus & Grafana containers cleanly and prove dashboards + metric history survive
docker restart trackasap-prometheus trackasap-grafana
```
1. Refresh **Grafana (`:3001/d/trackasap-overview`)**:
   - The 8-panel dashboard reloads automatically via `devops/grafana/provisioning/` (zero manual setup), **AND all historical RPS/latency spikes from Demo 1–4 are still intact on the graph** from `prometheus_data`!
2. Show **Redis AOF (`--appendonly yes`)** storing cache checkpoints inside `redis_data`.
3. Show **GitHub Actions UI (`https://github.com/rajgupta04/TrackAsap/actions`)** on branch `devops`: all 3 CI jobs (**Backend Jest 35/35**, **Frontend Vitest 14/14 + Build**, **`devops-verify`**) green.

---

## Closing Statement (30 sec)
> "To summarize: TrackAsap started with fragile manual server setup. By combining **Terraform** for cloud provisioning, **Ansible + Puppet** for push deploys and drift control, **Docker Compose + Nginx** for reproducible runtime, and **Prometheus + Grafana + Nagios** for dual-layer observability, we proved live that TrackAsap can **detect faults automatically, fail open safely, retain metric checkpoints across restarts, and recover cleanly with a single command.** Thank you—happy to take questions!"
