#!/bin/bash

# DNS Manager Deployment Script
# This script automates the deployment process

set -e

echo "=================================="
echo "DNS Manager Deployment Script"
echo "=================================="
echo ""

# Variables
DOMAIN="your-domain.com"
APP_DIR="/var/www/dns-manager"
USER="www-data"
GROUP="www-data"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if running as root
if [ "$EUID" -ne 0 ]; then 
    echo -e "${RED}Please run as root${NC}"
    exit 1
fi

echo -e "${GREEN}Step 1: Installing dependencies...${NC}"
apt-get update
apt-get install -y python3.11 python3.11-venv python3-pip nginx mongodb certbot python3-certbot-nginx nodejs npm

# Install Yarn
npm install -g yarn

echo -e "${GREEN}Step 2: Creating application directory...${NC}"
mkdir -p $APP_DIR
mkdir -p /var/log/dns-manager
chown -R $USER:$GROUP /var/log/dns-manager

echo -e "${GREEN}Step 3: Setting up backend...${NC}"
cd $APP_DIR

# Copy backend files
if [ -d "backend" ]; then
    cd backend
    
    # Create virtual environment
    python3.11 -m venv venv
    source venv/bin/activate
    
    # Install dependencies
    pip install --upgrade pip
    pip install -r requirements.txt
    
    # Set permissions
    chown -R $USER:$GROUP $APP_DIR/backend
    
    echo -e "${YELLOW}Don't forget to configure backend/.env${NC}"
else
    echo -e "${RED}Backend directory not found${NC}"
    exit 1
fi

echo -e "${GREEN}Step 4: Setting up frontend...${NC}"
cd $APP_DIR

if [ -d "frontend" ]; then
    cd frontend
    
    # Install dependencies
    yarn install
    
    echo -e "${YELLOW}Don't forget to update REACT_APP_BACKEND_URL in frontend/.env${NC}"
    
    # Build frontend
    echo -e "${GREEN}Building frontend...${NC}"
    yarn build
    
    # Set permissions
    chown -R $USER:$GROUP $APP_DIR/frontend
else
    echo -e "${RED}Frontend directory not found${NC}"
    exit 1
fi

echo -e "${GREEN}Step 5: Setting up systemd service...${NC}"
cp $APP_DIR/dns-manager-backend.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable dns-manager-backend

echo -e "${GREEN}Step 6: Configuring Nginx...${NC}"
cp $APP_DIR/nginx.conf /etc/nginx/sites-available/dns-manager

# Update domain in nginx config
sed -i "s/your-domain.com/$DOMAIN/g" /etc/nginx/sites-available/dns-manager

# Enable site
ln -sf /etc/nginx/sites-available/dns-manager /etc/nginx/sites-enabled/

# Test nginx configuration
nginx -t

echo -e "${GREEN}Step 7: Setting up SSL with Let's Encrypt...${NC}"
echo -e "${YELLOW}Make sure your domain points to this server before proceeding${NC}"
read -p "Proceed with SSL setup? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    certbot --nginx -d $DOMAIN --non-interactive --agree-tos --email admin@$DOMAIN
else
    echo -e "${YELLOW}Skipping SSL setup. You can run it later with: certbot --nginx -d $DOMAIN${NC}"
fi

echo -e "${GREEN}Step 8: Starting services...${NC}"
systemctl start dns-manager-backend
systemctl restart nginx

echo -e "${GREEN}Step 9: Checking service status...${NC}"
systemctl status dns-manager-backend --no-pager
systemctl status nginx --no-pager

echo ""
echo -e "${GREEN}=================================="
echo "Deployment Complete!"
echo "==================================${NC}"
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo "1. Configure backend/.env with your settings"
echo "2. Update frontend/.env with your backend URL"
echo "3. Restart backend: sudo systemctl restart dns-manager-backend"
echo "4. Create admin user through the web interface"
echo ""
echo -e "${GREEN}Access your application at: https://$DOMAIN${NC}"
echo -e "${GREEN}API documentation: https://$DOMAIN/api/docs${NC}"
echo ""
echo -e "${YELLOW}Monitor logs:${NC}"
echo "Backend: sudo journalctl -u dns-manager-backend -f"
echo "Nginx: sudo tail -f /var/log/nginx/dns-manager-access.log"
echo ""