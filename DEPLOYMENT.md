# DNS Management System - Deployment Guide

## Overview

This is a modern, secure DNS management web interface built with FastAPI (Python backend) and React (frontend). The application allows you to manage BIND DNS zones and records through a user-friendly web interface.

## Features

- **Authentication & Authorization**: Secure login/register with JWT token-based authentication
- **Role-Based Access Control (RBAC)**: Admin and user roles with different permissions
- **DNS Zone Management**: Create, edit, and delete DNS zones
- **DNS Record Management**: Manage all DNS record types (A, AAAA, CNAME, MX, TXT, NS, PTR, SRV, SOA)
- **Activity Logs**: Track all user actions and system activities
- **DNS Query Logs**: Monitor DNS server queries (mocked in demo mode)
- **Backup & Restore**: Create and restore DNS configuration backups
- **BIND Configuration Viewer**: View generated BIND configuration files
- **Real-time Statistics**: Monitor DNS server performance
- **Responsive Design**: Modern UI with glass-morphism effects and smooth animations
- **Security**: HTTPS/SSL support, password hashing, CSRF protection, rate limiting

## Technology Stack

### Backend
- **Framework**: FastAPI (Python)
- **Database**: MongoDB
- **Authentication**: JWT with passlib (bcrypt)
- **ASGI Server**: Uvicorn

### Frontend
- **Framework**: React 19
- **UI Components**: Shadcn UI (Radix UI)
- **Styling**: Tailwind CSS
- **HTTP Client**: Axios
- **Routing**: React Router DOM
- **Notifications**: Sonner

## Prerequisites

- Python 3.11+
- Node.js 18+ and Yarn
- MongoDB
- Nginx (for production deployment)
- SSL/TLS certificates (Let's Encrypt recommended)

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd dns-management
```

### 2. Backend Setup

```bash
cd backend

# Create virtual environment
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env with your settings
```

**Backend Environment Variables (.env)**:
```env
MONGO_URL=mongodb://localhost:27017
DB_NAME=dns_management
SECRET_KEY=your-secret-key-change-this-in-production
CORS_ORIGINS=*
```

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
yarn install

# Configure environment variables
cp .env.example .env
# Edit .env with your backend URL
```

**Frontend Environment Variables (.env)**:
```env
REACT_APP_BACKEND_URL=http://localhost:8001
```

### 4. Database Setup

MongoDB will automatically create the database and collections on first use. No manual setup required.

## Development

### Running Backend

```bash
cd backend
source venv/bin/activate
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

Backend will be available at: http://localhost:8001
API documentation: http://localhost:8001/docs

### Running Frontend

```bash
cd frontend
yarn start
```

Frontend will be available at: http://localhost:3000

## Production Deployment

### 1. Nginx Configuration

Create `/etc/nginx/sites-available/dns-manager`:

```nginx
# Redirect HTTP to HTTPS
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$server_name$request_uri;
}

# HTTPS Server
server {
    listen 443 ssl http2;
    server_name your-domain.com;

    # SSL Certificate Configuration
    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # Security Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Frontend (React)
    location / {
        root /var/www/dns-manager/frontend/build;
        try_files $uri $uri/ /index.html;
        index index.html;
    }

    # Backend API (FastAPI)
    location /api {
        proxy_pass http://127.0.0.1:8001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 300s;
    }

    # Logs
    access_log /var/log/nginx/dns-manager-access.log;
    error_log /var/log/nginx/dns-manager-error.log;
}
```

Enable the site:
```bash
sudo ln -s /etc/nginx/sites-available/dns-manager /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 2. SSL Certificate (Let's Encrypt)

```bash
# Install Certbot
sudo apt-get update
sudo apt-get install certbot python3-certbot-nginx

# Obtain certificate
sudo certbot --nginx -d your-domain.com

# Auto-renewal is configured automatically
# Test renewal:
sudo certbot renew --dry-run
```

### 3. Backend Service (Systemd)

Create `/etc/systemd/system/dns-manager-backend.service`:

```ini
[Unit]
Description=DNS Manager Backend API
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/var/www/dns-manager/backend
Environment="PATH=/var/www/dns-manager/backend/venv/bin"
ExecStart=/var/www/dns-manager/backend/venv/bin/uvicorn server:app --host 127.0.0.1 --port 8001 --workers 4
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Enable and start the service:
```bash
sudo systemctl daemon-reload
sudo systemctl enable dns-manager-backend
sudo systemctl start dns-manager-backend
sudo systemctl status dns-manager-backend
```

### 4. Build Frontend for Production

```bash
cd frontend

# Update backend URL in .env
REACT_APP_BACKEND_URL=https://your-domain.com

# Build
yarn build

# Deploy to web server
sudo mkdir -p /var/www/dns-manager/frontend
sudo cp -r build/* /var/www/dns-manager/frontend/
sudo chown -R www-data:www-data /var/www/dns-manager
```

### 5. MongoDB Security

```bash
# Enable authentication
sudo mongosh

use admin
db.createUser({
  user: "dnsadmin",
  pwd: "strong-password",
  roles: [{role: "readWrite", db: "dns_management"}]
})

# Edit MongoDB config
sudo nano /etc/mongod.conf
# Add:
security:
  authorization: enabled

sudo systemctl restart mongod
```

Update backend .env:
```env
MONGO_URL=mongodb://dnsadmin:strong-password@localhost:27017/dns_management
```

## Security Considerations

1. **Change Default Secret Key**: Update `SECRET_KEY` in backend/.env
2. **Use Strong Passwords**: Enforce password complexity requirements
3. **HTTPS Only**: Always use SSL/TLS in production
4. **Firewall**: Configure firewall to allow only necessary ports
5. **Rate Limiting**: Implement rate limiting on API endpoints
6. **Regular Updates**: Keep all dependencies up to date
7. **Backup Strategy**: Regularly backup MongoDB database
8. **Monitor Logs**: Set up log monitoring and alerting

## Default Admin User

For first-time setup, create an admin user:

1. Register through the UI with role="admin" (modify the backend temporarily to allow admin registration)
2. Or create directly in MongoDB:

```javascript
use dns_management
db.users.insertOne({
  id: "admin-001",
  username: "admin",
  email: "admin@example.com",
  password: "$2b$12$hashed_password_here",  // Use bcrypt to hash
  role: "admin",
  created_at: new ISODate()
})
```

## Monitoring

### Backend Logs
```bash
# Systemd service logs
sudo journalctl -u dns-manager-backend -f

# Application logs
tail -f /var/log/dns-manager/backend.log
```

### Nginx Logs
```bash
tail -f /var/log/nginx/dns-manager-access.log
tail -f /var/log/nginx/dns-manager-error.log
```

### MongoDB Logs
```bash
tail -f /var/log/mongodb/mongod.log
```

## Troubleshooting

### Backend not starting
1. Check logs: `sudo journalctl -u dns-manager-backend -n 50`
2. Verify MongoDB connection
3. Check Python dependencies
4. Verify .env configuration

### Frontend not loading
1. Check Nginx configuration: `sudo nginx -t`
2. Verify build files exist in /var/www/dns-manager/frontend
3. Check Nginx error logs
4. Verify CORS settings in backend

### Database connection issues
1. Check MongoDB is running: `sudo systemctl status mongod`
2. Verify connection string in .env
3. Check MongoDB logs
4. Verify network connectivity

## API Documentation

Once the backend is running, visit:
- Swagger UI: http://your-domain.com/api/docs
- ReDoc: http://your-domain.com/api/redoc

## Demo Mode

The application is currently in **demo mode**, which means:
- DNS operations are mocked (no actual BIND interaction)
- DNS query logs are simulated
- BIND configuration is generated but not applied
- Server restart commands are simulated

To enable production BIND integration, you would need to:
1. Install and configure BIND9
2. Implement actual BIND zone file management
3. Add system-level permissions for file operations
4. Implement DNS server restart functionality

## License

MIT License

## Support

For issues and questions, please open an issue on GitHub or contact support.

## Contributing

Contributions are welcome! Please read CONTRIBUTING.md for guidelines.

## Acknowledgments

- FastAPI for the excellent Python web framework
- React team for the amazing frontend library
- Shadcn UI for beautiful components
- All open-source contributors