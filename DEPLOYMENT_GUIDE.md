# 🚀 RoBlockSec Enterprise Breach Platform: VPS Deployment Manual

A complete guide to deploying the Breach & Attack Simulation (BAS) platform to any Linux Cloud VPS (DigitalOcean, AWS EC2, Hetzner, Linode, Hostinger, Azure) with high-availability Docker, persistent volume storage, and automatic reboot recovery.

---

## ⚡ 1. Quick Start (Zero-Setup Deployment in 3 Minutes)

On your clean VPS (Ubuntu 22.04 / 24.04 recommended):

```bash
# 1. Clone your repository
git clone https://github.com/tulasikrishnakumar/BREACH_SIM.git
cd BREACH_SIM

# 2. Make the deployment script executable and run it
chmod +x deploy.sh
./deploy.sh
```

The script will automatically:
1. Install Docker & Docker Compose if missing.
2. Generate secure random JWT keys in `.env`.
3. Build the production React frontend bundle via multi-stage Nginx.
4. Launch the FastAPI backend with 4 concurrent asynchronous workers.
5. Print your public web URL and login credentials.

---

## 💻 2. Recommended VPS Specifications

| Environment | Minimum | Recommended | Cost |
| :--- | :--- | :--- | :--- |
| **Demo / Testing (1 to 5,000 staff)** | 1 vCPU, 2 GB RAM, 20 GB SSD | 2 vCPU, 2 GB RAM | ~$5 to $6 / month |
| **Enterprise Production (35,000+ staff)** | 2 vCPU, 4 GB RAM, 40 GB SSD | 4 vCPU, 8 GB RAM | ~$10 to $18 / month |

*Recommended OS:* **Ubuntu 22.04 LTS** or **Ubuntu 24.04 LTS**.

---

## 🌐 3. Setting Up Custom Domain & Free SSL (HTTPS)

To give bank executives a secure corporate link (e.g., `https://drill.yesbank.in` or `https://sim.yourdomain.com`):

### Step A: Point your DNS
In your domain registrar (GoDaddy, Cloudflare, Namecheap), add an **A Record**:
* **Host**: `sim` (or `@`)
* **Points to**: `YOUR_VPS_PUBLIC_IP`

### Step B: Enable Free Let's Encrypt SSL
On your VPS terminal:

```bash
# Install Certbot
sudo apt-get update && sudo apt-get install -y certbot

# Stop Nginx temporarily to claim SSL certificate
docker compose down

# Generate SSL certificate (Replace with your actual domain and email)
sudo certbot certonly --standalone -d sim.yourdomain.com --preferred-challenges http --agree-tos -m admin@yourdomain.com

# Update .env
echo "PUBLIC_URL=https://sim.yourdomain.com" >> .env

# Restart platform
docker compose up -d
```

---

## 📧 4. Configuring Real Email Delivery (SMTP)

By default, simulations run in **Mock / Sandbox Mode** (simulation links and click tracking work 100% without sending real emails). 

To deliver genuine phishing simulation emails to 35,000 employees:
Open `.env` on your VPS:
```bash
nano .env
```

Set your corporate SMTP credentials:
```ini
# Google Workspace / Office 365 / Amazon SES / SendGrid
SMTP_SERVER=smtp.gmail.com
SMTP_PORT=587
EMAIL=security.drills@yesbank.in
PASSWORD=your_16_digit_app_password
```

Save and restart:
```bash
docker compose restart backend
```

---

## 🔄 5. Managing Your Platform

| Task | Command |
| :--- | :--- |
| **View Live Real-Time Logs** | `docker compose logs -f` |
| **View Backend Logs Only** | `docker compose logs -f backend` |
| **Restart Platform** | `docker compose restart` |
| **Stop Platform** | `docker compose down` |
| **Update to Latest Git Commit** | `git pull && docker compose up -d --build` |

---

## 🛡️ 6. Data Persistence & Backups

All 35,000 employees, custom templates, campaign tracking events, and remediation logs are stored in a persistent Docker volume (`backend_data`).

### To backup the database:
```bash
docker cp breachsim_backend:/app/data/app.db ./backup_$(date +%F).db
```

### To restore a backup:
```bash
docker cp ./backup_2026-11-29.db breachsim_backend:/app/data/app.db
docker compose restart backend
```
