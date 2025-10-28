# DNS Management System

A modern, secure web-based DNS management interface for managing BIND DNS zones and records. Built with FastAPI (Python) backend and React frontend.

![DNS Manager](https://img.shields.io/badge/DNS-Manager-blue)
![Python](https://img.shields.io/badge/Python-3.11+-green)
![React](https://img.shields.io/badge/React-19-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-Latest-teal)
![MongoDB](https://img.shields.io/badge/MongoDB-Latest-green)

## Features

### Core Functionality
- **User Authentication & Authorization**: JWT-based authentication with role-based access control
- **DNS Zone Management**: Create, edit, delete, and search DNS zones with SOA record configuration
- **DNS Record Management**: Full support for A, AAAA, CNAME, MX, TXT, NS, PTR, SRV, SOA records
- **Activity & DNS Logs**: Comprehensive logging with search and filtering
- **Backup & Restore**: Full configuration backups with restore capability
- **BIND Configuration**: View and manage BIND server configuration
- **Dashboard & Statistics**: Real-time performance metrics and analytics

### Security
- HTTPS/SSL support, JWT authentication, password hashing (bcrypt)
- CORS configuration, role-based access control, protection against common vulnerabilities

## Quick Start

### Prerequisites
- Python 3.11+, Node.js 18+, MongoDB, Nginx (production)

### Development Setup

```bash
# Backend
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn server:app --host 0.0.0.0 --port 8001 --reload

# Frontend (new terminal)
cd frontend
yarn install
yarn start
```

Access: http://localhost:3000

### Production Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for complete instructions, or run:
```bash
chmod +x deploy.sh
sudo ./deploy.sh
```

## Demo Mode

Currently in demo mode - all features work but DNS operations are mocked. To enable production BIND integration, install BIND9 and implement actual zone file management.

## API Documentation
- Swagger UI: http://localhost:8001/docs
- ReDoc: http://localhost:8001/redoc

## License
MIT License

## Support
For issues and questions, open an issue on GitHub or see [DEPLOYMENT.md](./DEPLOYMENT.md).
