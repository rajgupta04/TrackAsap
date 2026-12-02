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

> **Why this split works great on a 1 GB EC2:** You don't need `.env` database secrets or heavy builds on EC2. Ansible sets up **Nginx (CloudOps Showcase)** + **Nagios Core (`:8085`)** cleanly on AWS, while your laptop runs the full 8-container app stack!

#### Step 1: Launch Free Tier EC2 in AWS Console
1. Go to **AWS Console → EC2 → Launch instance** (region: **Mumbai `ap-south-1`**).
2. Name: `trackasap-ec2`, OS: **Amazon Linux 2023 AMI**, Type: **`t3.micro`** (Free Tier, 1 GB RAM).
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
