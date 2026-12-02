# TrackAsap DevOps — Beginner-Friendly Pitch, Setup & Live Demo Guide

> **Who this guide is for:** Written so **even a complete beginner** can understand what TrackAsap is, why manual hosting breaks, how each DevOps tool fixes a real problem, and exactly how to launch, demo, break, and recover everything step by step—both **locally (Docker)** and on **AWS EC2**.

---

## Part 1: The Presentation Pitch (Read Out Loud)

### 1.1 Intro — What Is TrackAsap? (1–2 min)
> "Hi everyone. **TrackAsap** is an AI-powered coding preparation and technical interview platform.
> Instead of one simple webpage, it runs multiple connected services:
> - A **React Frontend** served by **Nginx**,
> - A **Node.js 20 + Express API** powering an 11-world DSA roadmap, sandboxed online code judge, 75-day habit/physique analytics, and telemetry,
> - **Redis** (fast in-memory cache),
> - **MongoDB / Azure Cosmos DB** (primary database),
> - Plus an interactive **Architecture Lab** and **AI Voice Mock Interviewer**.
>
> Running one HTML file is easy—running all of these services reliably together is where DevOps comes in."

---

### 1.2 The Problem — Why Doing Everything Manually Was a "Heck of a Job" (1–2 min)
> "Before automating this, setting up servers by hand caused five constant headaches:
> 1. **Snowflake Servers:** Clicking through cloud consoles and typing commands over SSH meant no two environments ever matched. If a server died, rebuilding it took hours from memory.
> 2. **Hidden Routing Bugs:** One wrong trailing slash `/` in Nginx `proxy_pass` broke every `/api/*` call.
> 3. **Startup Race Conditions:** If the backend started before Redis was ready, requests failed during cold boots.
> 4. **Silent Outages & Config Drift:** If Redis froze or disk space filled up, nobody knew until users complained. One quick manual hotfix on a server wasn't saved in Git and vanished on rebuild.
> 5. **Risky Updates:** Restarting production manually dropped live traffic with zero health verification.
>
> So I automated the entire lifecycle with code—**now TrackAsap is powered end-to-end by DevOps tools.**"

---

### 1.3 How TrackAsap Is Powered by DevOps Tools (Plain-English Map)

| Tool | Plain-English Analogy | What It Does in TrackAsap |
| :--- | :--- | :--- |
| **Terraform** (`devops/terraform/`) | **The Architect / Builder** | Creates AWS EC2 servers, firewalls (Security Groups), and SSH keys from code (`terraform apply`), and auto-writes the server IP list for Ansible. |
| **Docker & Compose** (`docker-compose.yml`) | **Shipping Containers** | Packs Frontend, Backend, Redis, Prometheus, Grafana, and Nagios into identical isolated containers that boot in strict healthcheck order over `trackasap-net`. |
| **Nginx** (`:3000` / `:80`) | **The Front-Door Receptionist** | Serves the website, compresses files with `gzip`, and routes `/api/*` requests safely to the hidden Express backend. |
| **Ansible** (`devops/ansible/`) | **The Remote Robot (Push CMS)** | Connects over SSH (`site.yml` / `aws_ec2_nagios_only.yml`), installs software, injects configs, and guarantees running twice makes **0 redundant changes** (idempotency). |
| **Puppet + Hiera** (`devops/puppet/`) | **The Security Guard (Pull/Drift CMS)** | Continuously checks host rules (Docker log size caps `50m × 3`, Nginx `/metrics` IP lock, NRPE checks) so manual edits can't cause drift. |
| **Prometheus + Exporters** (`:9090`) | **The Flight Data Recorder** | Pulls live numbers (`/metrics`, CPU/RAM via `node-exporter`, cache stats via `redis-exporter`) every 15 seconds and evaluates **6 alert rules**. |
| **Grafana** (`:3001`) | **The Live Cockpit Dashboard** | Auto-loads an 8-panel visual dashboard showing RPS, P95 latency, memory, event-loop lag, and DB/Redis status. |
| **Nagios Core + NRPE** (`:8085`) | **The Smoke Alarm** | Actively pings servers/ports and runs `check_trackasap_health.sh` to report green **`OK`**, yellow **`WARNING`**, or red **`CRITICAL`**. |
| **GitHub Actions + `verify_devops.py`** | **The Automated Inspector** | Automatically runs 35 backend Jest tests, 14 frontend Vitest tests + Vite build, and 49 config checks on every push. |

---

### 1.4 How to Explain the Whole Flow (60-Second Master Story)

```text
[1. Developer Pushes Code to `devops` Branch]
        │
        ▼
[2. GitHub Actions CI + verify_devops.py]
    └── Runs 35 Jest tests, 14 Vitest tests + Vite build, YAML/JSON/HCL/Puppet/Compose checks
        │
        ▼
[3. Infrastructure & Configuration Management (IaC + CMS)]
    ├── Terraform      → Provisions AWS t3.micro EC2, Security Groups & generates inventory
    ├── Ansible (Push) → Configures Nginx + live EC2 metadata (server-info.js) + Nagios Core
    └── Puppet (Pull)  → Enforces continuous drift control (Docker logs, /metrics IP lock, NRPE)
        │
        ▼
[4. Runtime Architecture]
    ├── AWS EC2 (http://3.111.50.107)   → Nginx showcase + live EC2 facts + Nagios (:8085/nagios/)
    └── Local Docker Stack (trackasap-net)
          └── User (:3000 Nginx) → Express (:5000) → Redis (:6379) + Cosmos DB
        │
        ▼
[5. Dual-Layer Observability & Fault Recovery]
    ├── Metrics & Graphs: Express /metrics → Prometheus (:9090, 15s) → Grafana (:3001)
    └── Active Alarms:    Nagios (:8085) checks HTTP/PING/SSH + check_trackasap_health.sh
```

**Read-Out-Loud Script (Point at Screen While Speaking):**
> "Everything works in one connected pipeline from Git to live monitoring:
> 1. **First, Quality Gate:** Every commit to `devops` triggers GitHub Actions (`verify_devops.py`, Jest, Vitest), catching syntax or config errors before deployment.
> 2. **Second, Provision & Configure (CMS):** **Terraform** defines the AWS cloud footprint, **Ansible** pushes the setup—installing Nginx and Nagios on EC2—and **Puppet + Hiera** locks host files against manual drift. On our live EC2 page (`http://3.111.50.107/`), Ansible dynamically queried AWS Metadata (IMDSv2) at deploy time to inject the real Hostname (`ip-172-31-28-30`), Private IP, and Public IP (`3.111.50.107`).
> 3. **Third, Containerized App Runtime:** Locally over Docker's `trackasap-net`, **Nginx** (`:3000`) reverse-proxies `/api/*` to the **Node 20 Express backend** (`:5000`), which uses **Redis** (`:6379`) with fail-open resilience backed by **Cosmos DB**.
> 4. **Fourth, Dual-Layer Monitoring:** Notice on the static showcase card it states *'Illustrative — live status is on the Nagios dashboard'*. Real-time monitoring happens in two places: **Prometheus + Grafana** (`:9090` & `:3001`) collect time-series traffic, latency, and lag trends every 15 seconds, while **Nagios** (`:8085`) runs active pass/fail probes—turning **`WARNING`** if Redis fails open or **`CRITICAL`** if Nginx/Backend stops, until Ansible or Docker restores it back to **`OK`**."

---

## Part 2: Beginner Step-by-Step Setup (Choose Local, AWS EC2, or Both!)

### Option A: Run Full 8-Container Stack Locally (Laptop)

#### Step 1: Prerequisites (One-Time)
1. Install **Docker Desktop** (Windows/Mac) and **Python 3.10+**.
2. Open **Docker Desktop** and wait until the bottom-left engine status turns **green (Running)**.
3. *(First time only)* Install Python YAML checker:
   ```powershell
   pip install pyyaml
   ```

#### Step 2: Clone the `devops` Branch & Start Everything
```powershell
git clone -b devops https://github.com/rajgupta04/TrackAsap.git
cd TrackAsap

# Add your backend/.env file (PORT=8080, MONGODB_URI=..., JWT_SECRET=...)
# Then launch all 8 containers (App + Monitoring):
docker compose -f docker-compose.yml -f docker-compose.monitoring.yml up -d --build
```

#### Step 3: Verify All 8 Containers Are Running
```powershell
docker ps --filter "name=trackasap-" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```
You should see **`trackasap-frontend (healthy)`**, **`trackasap-backend (healthy)`**, **`trackasap-redis (healthy)`**, **`trackasap-prometheus`**, **`trackasap-grafana`**, **`trackasap-nagios`**, **`trackasap-redis-exporter`**, and **`trackasap-node-exporter`**.

#### Step 4: Open the 5 Live Browser Tabs
| Tab | What It Shows | Exact URL | Login |
| :---: | :--- | :--- | :--- |
| **1** | **TrackAsap App (Nginx → Express)** | `http://localhost:3000` | — |
| **2** | **Deep Health & Raw Metrics** | `http://localhost:5000/api/health/deep`<br>`http://localhost:5000/metrics` | — |
| **3** | **Prometheus Targets & Alerts** | `http://localhost:9090/targets`<br>`http://localhost:9090/alerts` | — |
| **4** | **Grafana Live Dashboard** | `http://localhost:3001/d/trackasap-overview` | `admin` / `trackasap_admin` |
| **5** | **Nagios Core Active Monitor** | `http://localhost:8085/nagios/` | `nagiosadmin` / `trackasap_nagios` |

---

### Option B: Run Ansible + Nginx + Nagios Live on AWS EC2 (`Amazon Linux 2023` Free Tier)

> **Why this split works great:** You don't need `.env` database secrets or heavy image builds on EC2. Ansible sets up **Nginx (CloudOps Showcase)** + **Nagios Core (`:8085`)** cleanly on AWS, while your laptop runs the full 8-container app stack!

#### Step 1: Launch Free Tier EC2 in AWS Console
1. Go to **AWS Console → EC2 → Launch instance** (region: **Mumbai `ap-south-1`**).
2. Name: `trackasap-ec2`, OS: **Amazon Linux 2023 AMI**, Type: **`t3.micro`** (Free Tier).
3. Key pair: Create/select one (or connect straight from browser via **EC2 Instance Connect**).
4. Click **Launch instance**.

#### Step 2: Open Required Firewall Ports (Security Group)
1. Click your EC2 instance → **Security** tab → click the **Security group** → **Edit inbound rules**.
2. Make sure these rules exist, then click **Save rules**:
   - **SSH (`22`)** — `0.0.0.0/0` (or *My IP*)
   - **HTTP (`80`)** — `0.0.0.0/0` *(Nginx status website)*
   - **HTTPS (`443`)** — `0.0.0.0/0`
   - **Custom TCP (`8085`)** — `0.0.0.0/0` (or *My IP*) *(Nagios Core UI)*

#### Step 3: Connect & Run Ansible Inside EC2
Click **Connect → EC2 Instance Connect → Connect** in AWS Console, then paste these 4 lines:
```bash
sudo dnf install -y git
sudo dnf install -y ansible-core || (sudo dnf install -y python3-pip && sudo pip3 install ansible-core)
git clone -b devops https://github.com/rajgupta04/TrackAsap.git ~/TrackAsap
sudo ansible-playbook -i "localhost," -c local ~/TrackAsap/devops/ansible/playbooks/aws_ec2_nagios_only.yml
```

#### Step 4: Open Your Live AWS URLs (Use `http://`, Not `https://`)
- **EC2 Live Status UI (with real EC2 Hostname & IPs injected by Ansible):** `http://<EC2_PUBLIC_IP>/`
- **EC2 Nagios Dashboard:** `http://<EC2_PUBLIC_IP>:8085/nagios/` (`nagiosadmin` / `trackasap_nagios`)

---

## Part 3: The Live Demo Playbook (Step-by-Step Execution)

Run these 5 demos in order during your presentation:

### Demo 1: Live Traffic & Code/Telemetry Injection (Local)
Show that traffic hitting Nginx flows through Express and plots in Grafana within seconds:
1. In **Grafana (`http://localhost:3001/d/trackasap-overview`)**, set the top-right auto-refresh dropdown to **`5s`**.
2. In PowerShell, inject 50 live HTTP requests through Nginx (`:3000`):
   ```powershell
   1..50 | ForEach-Object { Invoke-WebRequest -UseBasicParsing http://localhost:3000/api/health | Out-Null }
   ```
3. **Point Out:** Grafana **HTTP Request Rate** spikes immediately, **P95/P50 Latency** updates from Prometheus buckets, and `http://localhost:5000/metrics` increments `trackasap_http_requests_total`.

---

### Demo 2: Pre-Flight Config & CMS Validation + Idempotency
Prove that Terraform, Ansible, Puppet, Nagios, and Docker configs are verified automatically:

**Locally (PowerShell):**
```powershell
python devops/scripts/verify_devops.py
```
**On AWS EC2 (Prove Ansible Idempotency):**
```bash
# Running the exact same playbook a second time produces changed=0!
sudo ansible-playbook -i "localhost," -c local ~/TrackAsap/devops/ansible/playbooks/aws_ec2_nagios_only.yml
```
> **Explain:** *"Notice `changed=0`! Ansible checked Nginx, Docker, files, and Nagios, saw they were already in the desired state, and touched nothing."*

---

### Demo 3: Live Fault Failure #1 — Redis Cache Freeze (Fail-Open Resilience)
Show what happens when Redis freezes locally (`trackasap-redis`):
```powershell
docker pause trackasap-redis
```
1. Open **`http://localhost:5000/api/health/deep`** → `"status"` flips to **`"degraded"`** (`"redis": {"connected": false}`), **while `http://localhost:3000` still works** (TrackAsap fails open to MongoDB!).
2. In **Grafana (`:3001`)**: **Redis Cache Status** turns orange **`FAIL-OPEN`**.
3. In **Nagios (`:8085`)**: **Services → `Backend Deep Dependency Health` → Re-schedule the next check** → turns yellow **`WARNING - Redis degraded/unreachable; cache failing open`**.
4. In **Prometheus (`:9090/alerts`)**: `TrackAsapRedisDisconnected` starts firing.

**Recover:**
```powershell
docker unpause trackasap-redis
```
Re-schedule Nagios check → flips back to green **`OK`** and Grafana returns to **`READY`**.

---

### Demo 4: Live Fault Failure #2 — Service Crash & Automated Recovery

**Path A — Local Backend Crash & Docker Healthcheck Recovery:**
```powershell
docker stop trackasap-backend
```
- In **Nagios (`:8085`)**: re-schedule **`Backend Liveness Check`** → turns red **`CRITICAL`**.
- In **Prometheus (`:9090/targets`)**: `trackasap-backend` shows **`DOWN`**.
- Recover:
  ```powershell
  docker start trackasap-backend
  ```

**Path B — AWS EC2 Live Failure & Ansible Self-Recovery:**
```bash
# 1. Simulate Nginx crash on AWS EC2
sudo ansible localhost -c local -m service -a "name=nginx state=stopped"
```
- Refresh `http://<EC2_PUBLIC_IP>/` (site down) and check Nagios `http://<EC2_PUBLIC_IP>:8085/nagios/` → **Services → `HTTP Nginx Showcase` turns red `CRITICAL`** (`Connection refused`).
```bash
# 2. Recover automatically by re-running Ansible
sudo ansible-playbook -i "localhost," -c local ~/TrackAsap/devops/ansible/playbooks/aws_ec2_nagios_only.yml
```
- Nagios turns green **`OK`** and `http://<EC2_PUBLIC_IP>/` loads cleanly again!

---

### Demo 5: Checkpoint Retention & Persistent State Across Restarts
Prove that restarting monitoring containers does **not** erase dashboards or metric history:
```powershell
# Inspect persistent named volumes
docker volume ls --filter "name=trackasap"

# Restart Prometheus & Grafana live
docker restart trackasap-prometheus trackasap-grafana
```
- Refresh **`http://localhost:3001/d/trackasap-overview`**:
  1. The 8-panel dashboard comes straight back with **zero manual setup** (auto-provisioned from `devops/grafana/provisioning/`).
  2. All previous RPS/latency spikes from Demos 1–4 are **still retained** in `prometheus_data`.
  3. Redis preserves keys via AOF (`--appendonly yes`) inside `redis_data`.

---

## Part 4: Beginner Troubleshooting Cheat Sheet

| Issue | Quick Fix |
| :--- | :--- |
| **`http://<EC2_IP>` spins forever / times out** | Check AWS **Security Group → Inbound rules** has `80` and `8085` saved, AND make sure your browser URL starts with **`http://`** (not `https://`). |
| **`docker: failed to connect to dockerDesktopLinuxEngine`** | Open **Docker Desktop** from Windows Start Menu and wait until the engine icon turns green, then run `docker compose -f docker-compose.yml -f docker-compose.monitoring.yml up -d`. |
| **Nagios asks for login repeatedly or gives 401** | Use `nagiosadmin` / `trackasap_nagios` (or check `docker-compose.monitoring.yml` / `aws_ec2_nagios_only.yml`). |
| **EC2 Nagios shows `PENDING` at first** | Wait 30–60 seconds or click the service name → **Re-schedule the next check of this service** → **Commit**. |
| **Forgot EC2 Public IP** | Inside EC2 terminal run: `curl -s http://checkip.amazonaws.com` |

---

## Part 5: Complete Tool-by-Tool Cheatsheet (Fast Revision)

> **Don't try to memorize everything word-for-word.** For each tool, remember just **3 things**: *(1) What problem it solves, (2) How it works, (3) Where it lives in TrackAsap.*

---

### 1. Terraform — *Infrastructure as Code (IaC)*
- **What it is:** A declarative provisioning tool that creates, updates, and destroys cloud resources (VMs, firewalls, SSH keys) from `.tf` files instead of clicking in the AWS Console.
- **Why TrackAsap needed it:** Manually clicking through AWS to create EC2 instances, Security Groups, and key pairs is slow and non-reproducible.
- **How it works:**
  1. Write desired state in HCL (`devops/terraform/*.tf`).
  2. `terraform plan` previews changes before touching AWS.
  3. `terraform apply` creates the AWS `t3.micro` Ubuntu 22.04 EC2 instance (`trackasap-aws-key`, Security Groups on ports `22`, `80`, `443`, `8085`, `5666`, optional monitor VM via `var.enable_monitor_vm`), and **auto-generates** Ansible's inventory file (`hosts.generated.ini`).
- **Exact files:** `devops/terraform/providers.tf` (`hashicorp/aws ~> 5.0`), `main.tf`, `variables.tf`, `outputs.tf`
- **Say this in viva:** *"Terraform is our Infrastructure-as-Code layer. It creates the AWS EC2 instance, Security Groups, and SSH key deterministically from HCL code, then exports the generated IP straight into Ansible's inventory so the next stage needs zero manual copy-paste."*

---

### 2. Ansible — *Push-Based Configuration Management (CMS)*
- **What it is:** An **agentless** automation tool that connects over SSH (or locally with `-c local`) and runs YAML playbooks to install packages, copy files, render templates, and start services.
- **Why TrackAsap needed it:** Even after Terraform creates a server, it is blank OS. SSHing in to type `dnf install`, configure Nginx, and write Nagios configs by hand causes human error and drift.
- **Key concept — Idempotency:** Running the same playbook 1 time or 10 times produces the exact same end state. The second run shows `changed=0`.
- **How it works in TrackAsap:**
  - **On AWS EC2 (`devops/ansible/playbooks/aws_ec2_nagios_only.yml`):** Installs `nginx` + `docker`, copies the CloudOps showcase website, queries **AWS EC2 IMDSv2** (`169.254.169.254`) to inject real live `hostname`, `privateIp`, and `publicIp` into `server-info.js`, renders `ec2-host.cfg.j2`, and starts **Nagios Core 4** on port `8085`.
  - **Multi-node playbook (`devops/ansible/playbooks/site.yml`):** Provisions `app_servers` (`docker_host`, `trackasap_app`, `monitoring_agent`), `ai_workers`, and `monitoring_servers`.
- **Say this in viva:** *"Ansible is our push-based CMS. It connects over SSH without needing an agent on the target, uses Jinja2 templates and EC2 metadata to configure Nginx and Nagios, and is completely idempotent (`changed=0` on re-runs)."*

---

### 3. Puppet + Hiera — *Pull-Based Drift Control & Compliance CMS*
- **What it is:** A declarative configuration management tool focused on **continuous enforcement**—an agent pulls catalog rules from manifests (`.pp`) + Hiera YAML data and reverts unauthorized manual changes.
- **Why TrackAsap needed it:** If an admin logs into a server and deletes a firewall restriction or removes Docker log limits, Ansible won't know until you run it again—Puppet locks those rules continuously.
- **How it works in TrackAsap (`devops/puppet/`):**
  - `manifests/site.pp`: Classifies nodes by hostname regex (`trackasap-app-*` gets `docker`, `nginx`, `nagios_nrpe`; `trackasap-ai-*` gets `docker`, `nagios_nrpe`).
  - `data/common.yaml` (**Hiera** separates configuration values from code): sets ports (`5000`, `3000`, `6379`), `nagios_allowed_hosts` (`127.0.0.1`, `::1`, `10.0.2.10`), and Docker log rotation (`50m` × `3` files).
  - Enforces Nginx `/metrics` IP locking and NRPE checks (`trackasap::nginx`, `trackasap::nagios_nrpe`).
- **Say this in viva:** *"Puppet complements Ansible as our pull-based drift-prevention layer. With Hiera separating data (`common.yaml`) from Puppet manifests (`site.pp`), it continuously enforces Docker log rotation, NRPE allowed hosts, and Nginx `/metrics` access rules."*

---

### 4. Docker & Docker Compose — *Containerization & Orchestration*
- **What it is:** Packages an app and all its exact runtime dependencies (Node 20, Nginx Alpine, Redis 7) into isolated lightweight containers, while **Docker Compose** runs multi-container stacks together on a shared virtual network.
- **Why TrackAsap needed it:** Fixes *"it works on my machine"* and startup race conditions where Express tries to query Redis before Redis finishes booting.
- **How it works in TrackAsap (`docker-compose.yml` + `docker-compose.monitoring.yml`):**
  - Creates bridge network `trackasap-net` (containers talk by service name like `http://trackasap-backend:8080`).
  - Uses **`depends_on: condition: service_healthy`**: `redis` (Redis ping) → `backend` (`/api/health` on `:8080`, mapped to `:5000`) → `frontend` (`/nginx-health` on `:8080`, mapped to `:3000`).
  - Persists state across restarts using named volumes (`redis_data` with `--appendonly yes`, `prometheus_data`, `grafana_data`).
- **Say this in viva:** *"Docker Compose orchestrates 8 containers over `trackasap-net` in strict healthcheck dependency order—Redis healthy first, then Express backend, then Nginx frontend—with named volumes preserving Redis AOF, Prometheus metrics, and Grafana state."*

---

### 5. Nginx — *Web Server & Reverse Proxy*
- **What it is:** A high-performance web server and reverse proxy that sits at the public entry point (`:80` on EC2, `:3000` locally).
- **Why TrackAsap needed it:** Serves static React/HTML assets fast with caching and gzip, while hiding the Node.js backend (`:5000` / internal `:8080`) behind clean `/api/*` routing without CORS headaches.
- **How it works:**
  - Serves static build files (or the CloudOps dashboard on EC2 `/usr/share/nginx/html`).
  - Routes `/api/*` via `proxy_pass` to the Express backend (`frontend/nginx.conf`), exposes `/nginx-health` for Docker/Nagios liveness checks, and restricts internal endpoints.
- **Say this in viva:** *"Nginx is the front-door reverse proxy. It serves our static frontend, handles compression, exposes `/nginx-health` for health checks, and forwards `/api/*` requests safely to the internal Express container."*

---

### 6. Nagios Core + NRPE — *Active Availability & Threshold Alerting*
- **What it is:** An active monitoring engine that probes hosts/services on a schedule and triggers **`OK`** (green), **`WARNING`** (yellow), or **`CRITICAL`** (red) alarms. **NRPE** (Nagios Remote Plugin Executor) lets Nagios run checks inside remote Linux servers over TCP port `5666`.
- **Why TrackAsap needed it:** Metrics graphs alone don't tell you cleanly at a glance whether every dependency is healthy right now or fail with a clear alarm code (`0=OK, 1=WARNING, 2=CRITICAL`).
- **How it works in TrackAsap:**
  - **Local (`:8085/nagios/`, config in `devops/nagios/objects/trackasap-services.cfg`):** Runs 5 checks: `Backend Liveness Check` (`/api/health`), `Backend Deep Dependency Health` (`check_trackasap_health!8080` → turns **`WARNING`** if Redis disconnects while Mongo stays up!), `Prometheus Metrics Endpoint` (`/metrics`), `Frontend Nginx Health` (`/nginx-health`), and `Redis TCP Port 6379`.
  - **AWS EC2 (`:8085/nagios/`, template `devops/nagios/ec2-only/ec2-host.cfg.j2`):** Actively checks `PING`, `HTTP Nginx Showcase` (`check_http -p 80`), and `SSH Service` (`check_ssh -p 22`).
- **Say this in viva:** *"Nagios Core is our active smoke alarm. Locally it monitors 5 service endpoints including our custom script `check_trackasap_health`, and on EC2 it probes PING, HTTP on port 80, and SSH on port 22—catching outages immediately."*

---

### 7. Prometheus (+ Exporters) — *Time-Series Metrics & Alert Rules*
- **What it is:** A pull-based monitoring database that scrapes HTTP `/metrics` endpoints every 15 seconds, stores numbers over time, and evaluates alert expressions (PromQL).
- **Why TrackAsap needed it:** Nagios says *“Up or Down right now”*; Prometheus answers *“How fast is request rate growing, what is P95 latency, and is Node.js event-loop lag rising over the last 10 minutes?”*
- **How it works (`devops/prometheus/prometheus.yml` + `alerts.yml`):**
  - Scrapes 4 targets every `15s`: `prometheus` (`:9090`), `trackasap-backend:8080/metrics`, `redis-exporter:9121`, and `node-exporter:9100`.
  - Evaluates **6 alert rules**: `TrackAsapBackendDown`, `TrackAsapMongoDBDisconnected`, `TrackAsapRedisDisconnected`, `TrackAsapHigh5xxRate` (>5%), `TrackAsapHighP95Latency` (>1.5s), and `TrackAsapHighEventLoopLag` (>0.25s).
- **Say this in viva:** *"Prometheus scrapes our Express `/metrics`, Redis Exporter, and Node Exporter every 15 seconds, stores time-series counters and latency histograms, and evaluates 6 alert rules like high 5xx rate, P95 latency, and Redis fail-open disconnects."*

---

### 8. Grafana — *Real-Time Visual Dashboards*
- **What it is:** A visualization platform that queries Prometheus using PromQL and renders live graphs, gauges, and stat panels.
- **Why TrackAsap needed it:** Raw Prometheus text lines aren't readable during an incident or live demo—Grafana turns them into an executive cockpit, and **auto-provisions** dashboards from JSON (`devops/grafana/provisioning/`) so dashboards survive container rebuilds.
- **Exact files:** `devops/grafana/provisioning/datasources/datasource.yml`, `dashboards/trackasap-overview.json` (8-panel dashboard at `http://localhost:3001/d/trackasap-overview`).
- **Say this in viva:** *"Grafana auto-provisions its Prometheus datasource and 8-panel TrackAsap dashboard directly from Git JSON, showing live RPS, P95 latency, memory, event-loop lag, and DB/Redis states with zero manual click-setup."*

---

### 9. GitHub Actions + `verify_devops.py` — *CI Quality Gate*
- **What it is:** An automated CI pipeline triggered on every `git push` or Pull Request (`.github/workflows/test.yml`).
- **Why TrackAsap needed it:** Prevents broken code or syntax-invalid Terraform/Ansible/Puppet/Nagios/Compose files from ever reaching the branch.
- **How it works:** Runs 3 parallel jobs on `ubuntu-latest`: Backend Jest integration tests, Frontend Vitest tests + `vite build`, and `python devops/scripts/verify_devops.py` (validating YAML, JSON, Nagios `.cfg`, Puppet `.pp`, Terraform `.tf`, Docker Compose files, and `.dockerignore`).
- **Say this in viva:** *"GitHub Actions runs backend tests, frontend tests + build, and `verify_devops.py` on every push—catching YAML, HCL, Puppet, Nagios, or Compose syntax bugs before deployment."*

---

## Part 6: Top 10 Viva Questions & 15-Second Answers

1. **Q: Why use BOTH Ansible and Puppet? Isn't one enough?**
   > *"Ansible is **push-based & agentless**—ideal for step-by-step app deployment and one-shot EC2 provisioning (`site.yml`, `aws_ec2_nagios_only.yml`). Puppet is **pull-based**—ideal for continuous drift enforcement (`site.pp` + Hiera) so Docker log limits, NRPE rules, and Nginx permissions stay locked even if someone edits a file manually."*
2. **Q: Why use BOTH Nagios and Prometheus + Grafana?**
   > *"They solve different observability problems. **Nagios** is active binary health alerting (`OK` / `WARNING` / `CRITICAL` on HTTP, SSH, PING, and custom health scripts). **Prometheus + Grafana** track time-series performance trends (RPS, P95 latency, memory, event-loop lag) over time."*
3. **Q: What does "Idempotent" mean, and how do you prove it?**
   > *"Running an operation multiple times leaves the system in the exact same state without repeating changes. We prove it live by running the Ansible EC2 playbook twice—the second run reports **`changed=0`**."*
4. **Q: What is Hiera in Puppet?**
   > *"Hiera separates configuration data (`devops/puppet/data/common.yaml`, like ports and allowed Nagios IPs) from Puppet logic (`.pp` manifests), so you change environment values without rewriting code."*
5. **Q: What happens in TrackAsap if Redis goes down?**
   > *"TrackAsap is engineered to **fail open**. Requests fall back directly to MongoDB/Cosmos DB so users aren't blocked, while `/api/health/deep` reports `degraded`, Grafana shows `FAIL-OPEN`, and Nagios switches to `WARNING`."*
6. **Q: How does Ansible know the live AWS Public IP without hardcoding it?**
   > *"In `aws_ec2_nagios_only.yml`, Ansible fetches an **IMDSv2** session token from `169.254.169.254` and reads `public-ipv4` plus `ansible_facts` to generate `server-info.js` dynamically at deploy time."*
7. **Q: How do Docker containers talk to each other without hardcoded IPs?**
   > *"They share the `trackasap-net` Docker bridge network, which provides built-in DNS—so Nginx proxies `/api/*` directly to `backend`, and Prometheus scrapes `trackasap-backend:8080/metrics`."*
8. **Q: What prevents race conditions when `docker compose up` starts everything at once?**
   > *"`depends_on` with `condition: service_healthy`. Docker waits for `redis-cli ping` to pass before starting `backend`, and waits for `/api/health` to return HTTP 200 before starting `frontend`."*
9. **Q: What happens to Grafana dashboards and Prometheus graphs if a container crashes or restarts?**
   > *"Nothing is lost. Grafana dashboards are provisioned as code from Git (`devops/grafana/provisioning/`), while metric history and Redis keys live in Docker named volumes (`prometheus_data`, `grafana_data`, `redis_data`)."*
10. **Q: What is the difference between Terraform (IaC) and Ansible/Puppet (CMS)?**
    > *"Terraform **provisions the infrastructure** (EC2 VM, VPC security groups, SSH keys), while Ansible and Puppet **configure what runs inside** those servers (packages, Nginx, Nagios, permissions)."*

---

## Part 7: Your Calm 2-Hour Prep Schedule (Do Only This!)

Take a deep breath—you already have a **working live AWS EC2 site + Nagios** AND a **working local 8-container stack**. Follow this 2-hour checklist and you will be completely ready:

- [ ] **0:00 – 0:25 | Read Part 1 + Part 5 once (No coding yet):**
  Read the 60-second Master Story (Section 1.4) and each tool's **"Say this in viva"** line in Part 5.
- [ ] **0:25 – 0:50 | Boot & verify everything cleanly:**
  1. Start local stack: `docker compose -f docker-compose.yml -f docker-compose.monitoring.yml up -d`
  2. Run: `python devops/scripts/verify_devops.py`
  3. Open your 5 local browser tabs + 2 AWS tabs (`http://3.111.50.107/` and `http://3.111.50.107:8085/nagios/`).
- [ ] **0:50 – 1:35 | Dry-run Demos 1–5 once out loud:**
  - Demo 1 (50 requests → Grafana spike)
  - Demo 2 (`verify_devops.py` + Ansible re-run showing `changed=0`)
  - Demo 3 (`docker pause trackasap-redis` → `WARNING` / `FAIL-OPEN` → `unpause`)
  - Demo 4 (Stop Nginx on EC2 via Ansible → Nagios `CRITICAL` → re-run playbook → `OK`)
  - Demo 5 (`docker restart trackasap-prometheus trackasap-grafana` → data still there)
- [ ] **1:35 – 2:00 | Skim Part 6 (Top 10 Viva Questions) + Rest 10 mins:**
  Close extra tabs, keep terminals clean with commands ready in history (`↑` arrow), drink water, and relax—you built a real end-to-end pipeline.
