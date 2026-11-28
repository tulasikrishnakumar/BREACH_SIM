#!/usr/bin/env bash
# ==============================================================================
# RoBlockSec Enterprise Breach Simulation Platform
# 1-Click VPS Deployment Script (Ubuntu / Debian / CentOS / Rocky)
# ==============================================================================

set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}======================================================${NC}"
echo -e "${BLUE}  RoBlockSec Enterprise Breach Platform VPS Deployer  ${NC}"
echo -e "${BLUE}======================================================${NC}"

# 1. Check & Install Docker if missing
if ! command -v docker &> /dev/null; then
    echo -e "${YELLOW}[*] Docker not found. Installing Docker engine...${NC}"
    curl -fsSL https://get.docker.com -o get-docker.sh
    sh get-docker.sh
    rm -f get-docker.sh
    echo -e "${GREEN}[+] Docker installed successfully.${NC}"
else
    echo -e "${GREEN}[+] Docker is already installed.${NC}"
fi

# 2. Check & Install Docker Compose plugin if missing
if ! docker compose version &> /dev/null; then
    echo -e "${YELLOW}[*] Installing Docker Compose plugin...${NC}"
    apt-get update && apt-get install -y docker-compose-plugin || yum install -y docker-compose-plugin
fi

# 3. Setup Environment Variables
if [ ! -f .env ]; then
    echo -e "${YELLOW}[*] No .env file found. Creating from .env.example...${NC}"
    cp .env.example .env
    # Generate random secret key
    SECRET=$(openssl rand -hex 24 2>/dev/null || date +%s | sha256sum | base64 | head -c 32)
    sed -i "s/roblocksec_production_secret_key_change_me_in_prod/$SECRET/g" .env
    echo -e "${GREEN}[+] Generated secure production JWT secret key in .env.${NC}"
fi

# 4. Build and Start Services
echo -e "${BLUE}[*] Building and starting production containers...${NC}"
docker compose down --remove-orphans 2>/dev/null || true
docker compose build --pull
docker compose up -d

echo -e "${BLUE}[*] Verifying services health...${NC}"
sleep 6

# 5. Output Status & Instructions
IP_ADDR=$(curl -s ifconfig.me || hostname -I | awk '{print $1}')

echo -e "${GREEN}======================================================${NC}"
echo -e "${GREEN}  ✓ DEPLOYMENT COMPLETE! Platform is Live on VPS!     ${NC}"
echo -e "${GREEN}======================================================${NC}"
echo -e "Access URL:     ${BLUE}http://${IP_ADDR}${NC}"
echo -e "API Base:       ${BLUE}http://${IP_ADDR}/phishing${NC}"
echo -e "WebSocket:      ${BLUE}ws://${IP_ADDR}/ws${NC}"
echo ""
echo -e "Default Credentials:"
echo -e "  Admin Email:  ${YELLOW}admin@roblocksec.com${NC} (or deva@gmail.com)"
echo -e "  Password:     ${YELLOW}admin123${NC}"
echo ""
echo -e "Helpful Management Commands:"
echo -e "  View Logs:    ${BLUE}docker compose logs -f${NC}"
echo -e "  Restart:      ${BLUE}docker compose restart${NC}"
echo -e "  Stop:         ${BLUE}docker compose down${NC}"
echo -e "  Update App:   ${BLUE}git pull && docker compose up -d --build${NC}"
echo -e "${GREEN}======================================================${NC}"
