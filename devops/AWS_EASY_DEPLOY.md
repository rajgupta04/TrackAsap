# Easy AWS Free Tier (`t3.micro` 1 GB) Deployment Guide

Deploy **TrackAsap** (Express API + Nginx + CloudForge Status UI + Nagios Core + NRPE) onto a fresh **AWS account** in minutes with zero manual server setup.

---

## Memory-Safe Split (Why `t3.micro` 1 GB Never Crashes)
- **Frontend (`trackasap.in`):** Hosted on **Vercel** (zero RAM on EC2).
- **Database & Cache:** **Cosmos DB / MongoDB Atlas** + **Upstash Redis** (already configured in `backend/.env`).
- **AWS `t3.micro` (1 GiB RAM + 2 GB `/swapfile`):**
  - TrackAsap Express API (`pm2`, `--max-old-space-size=512`): ~150 MB
  - Nginx (`/` status page + `/api/*` proxy + `/nagios4` proxy): ~15 MB
  - Nagios Core 4 + Apache (`127.0.0.1:8085`) + NRPE (`check_trackasap_health.sh`): ~100 MB

---

## Step 1: One-Time Setup on Your New AWS Account

1. Sign in to **AWS Console** → **IAM → Users → Create user** (name: `trackasap-terraform`).
2. Select **Attach policies directly** → choose **`AmazonEC2FullAccess`** → **Create user**.
3. Open the user → **Security credentials → Create access key → Command Line Interface (CLI)** → save **Access Key ID** and **Secret Access Key**.
4. On your laptop, configure AWS CLI & generate an SSH key:
   ```powershell
   # Install AWS CLI & Terraform if not installed
   winget install Amazon.AWSCLI Hashicorp.Terraform

   aws configure
   # Region: ap-south-1 (Mumbai), Output: json

   ssh-keygen -t ed25519 -f "$HOME/.ssh/trackasap_aws" -N ""
   ```

---

## Step 2: Provision AWS EC2 + Security Groups + Inventory (Terraform)

```powershell
cd s:\Workplace\TrackAsap\devops\terraform
terraform init
$myIp = (Invoke-RestMethod https://ifconfig.me/ip).Trim() + "/32"
terraform apply -var="admin_cidr=$myIp"
```
Type `yes` when prompted. Terraform creates:
- `aws_key_pair` (`trackasap-aws-key`)
- `aws_security_group` (`trackasap-sg-app`: SSH `22` from your IP only, HTTP/HTTPS `80/443`)
- `aws_instance` (`t3.micro` Ubuntu 22.04 LTS in `ap-south-1`)
- Auto-generated `devops/ansible/inventory/hosts.generated.ini`

---

## Step 3: Configure Everything with Ansible

On Windows, run Ansible from **WSL2 Ubuntu** or **Docker** (`alpine:latest` with `ansible-core`) so SSH keys & playbooks run cleanly on Linux:

```powershell
# Using Docker (works directly from Windows PowerShell)
docker run --rm -it `
  -e ANSIBLE_CONFIG=/ansible/ansible.cfg `
  -v "${PWD}/devops/ansible:/ansible" `
  -v "$env:USERPROFILE\.ssh:/root/.ssh:ro" `
  -w /ansible alpine:latest sh -c "apk add --no-cache ansible-core openssh-client && ansible-playbook -i inventory/hosts.generated.ini playbooks/aws_1gb_site.yml"
```

---

## Step 4: Upload Your `.env` & Reload API

Replace `<EC2_PUBLIC_IP>` with the `app_public_ip` printed by Terraform:

```powershell
scp -i "$env:USERPROFILE\.ssh\trackasap_aws" s:\Workplace\TrackAsap\backend\.env ubuntu@<EC2_PUBLIC_IP>:/opt/trackasap/backend/.env
ssh -i "$env:USERPROFILE\.ssh\trackasap_aws" ubuntu@<EC2_PUBLIC_IP> "cd /opt/trackasap/backend && pm2 reload trackasap-api --update-env"
```

---

## Step 5: Open Your Live URLs!
- **Status UI (CloudForge + TrackAsap):** `http://<EC2_PUBLIC_IP>/`
- **TrackAsap Deep Health API:** `http://<EC2_PUBLIC_IP>/api/health/deep`
- **Nagios Dashboard:** `http://<EC2_PUBLIC_IP>/nagios4/` (`nagiosadmin` / `trackasap_nagios`)

### Optional Free HTTPS (When Domain `api.trackasap.in` Points to `<EC2_PUBLIC_IP>`)
```bash
ssh -i ~/.ssh/trackasap_aws ubuntu@<EC2_PUBLIC_IP> "sudo apt-get install -y certbot python3-certbot-nginx && sudo certbot --nginx -d api.trackasap.in"
```

### Zero-Downtime Updates Later
```bash
ansible-playbook -i inventory/hosts.generated.ini playbooks/aws_deploy.yml
```

### Clean Teardown Anytime (Avoid Any Billing)
```bash
cd devops/terraform
terraform destroy -var="admin_cidr=$(curl -4 -s ifconfig.me)/32"
```
