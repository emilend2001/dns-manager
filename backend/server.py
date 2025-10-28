from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone, timedelta
import jwt
from passlib.context import CryptContext
import random

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
SECRET_KEY = os.environ.get('SECRET_KEY', 'dns-management-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

# Create the main app
app = FastAPI(title="DNS Management API")
api_router = APIRouter(prefix="/api")

# ==================== Models ====================

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    email: EmailStr
    role: Literal["admin", "user"] = "user"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str
    role: Literal["admin", "user"] = "user"

class UserLogin(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: User

class DNSZone(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    domain: str
    email: str
    serial: int = Field(default_factory=lambda: int(datetime.now(timezone.utc).timestamp()))
    refresh: int = 86400
    retry: int = 7200
    expire: int = 3600000
    ttl: int = 3600
    created_by: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DNSZoneCreate(BaseModel):
    domain: str
    email: str
    refresh: int = 86400
    retry: int = 7200
    expire: int = 3600000
    ttl: int = 3600

class DNSRecord(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    zone_id: str
    name: str
    type: Literal["A", "AAAA", "CNAME", "MX", "TXT", "NS", "PTR", "SRV", "SOA"]
    value: str
    ttl: int = 3600
    priority: Optional[int] = None
    created_by: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DNSRecordCreate(BaseModel):
    name: str
    type: Literal["A", "AAAA", "CNAME", "MX", "TXT", "NS", "PTR", "SRV", "SOA"]
    value: str
    ttl: int = 3600
    priority: Optional[int] = None

class ActivityLog(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user: str
    action: str
    resource: str
    details: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DNSBackup(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    zones_count: int
    records_count: int
    created_by: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DNSStats(BaseModel):
    total_zones: int
    total_records: int
    total_queries: int
    successful_queries: int
    failed_queries: int
    avg_response_time: float

# ==================== Helper Functions ====================

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> User:
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    
    if isinstance(user.get('created_at'), str):
        user['created_at'] = datetime.fromisoformat(user['created_at'])
    
    return User(**user)

async def log_activity(user: str, action: str, resource: str, details: str):
    log = ActivityLog(user=user, action=action, resource=resource, details=details)
    doc = log.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    await db.activity_logs.insert_one(doc)

# ==================== Auth Routes ====================

@api_router.post("/auth/register", response_model=User)
async def register(user_data: UserCreate):
    # Check if user exists
    existing = await db.users.find_one({"$or": [{"username": user_data.username}, {"email": user_data.email}]}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Username or email already exists")
    
    user = User(
        username=user_data.username,
        email=user_data.email,
        role=user_data.role
    )
    
    doc = user.model_dump()
    doc['password'] = hash_password(user_data.password)
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.users.insert_one(doc)
    await log_activity(user.username, "CREATE", "USER", f"User {user.username} registered")
    
    return user

@api_router.post("/auth/login", response_model=Token)
async def login(credentials: UserLogin):
    user_doc = await db.users.find_one({"username": credentials.username}, {"_id": 0})
    if not user_doc or not verify_password(credentials.password, user_doc['password']):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if isinstance(user_doc.get('created_at'), str):
        user_doc['created_at'] = datetime.fromisoformat(user_doc['created_at'])
    
    user = User(**{k: v for k, v in user_doc.items() if k != 'password'})
    
    access_token = create_access_token(
        data={"sub": user.id},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    
    await log_activity(user.username, "LOGIN", "AUTH", f"User {user.username} logged in")
    
    return Token(access_token=access_token, token_type="bearer", user=user)

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

# ==================== DNS Zones Routes ====================

@api_router.get("/zones", response_model=List[DNSZone])
async def get_zones(current_user: User = Depends(get_current_user)):
    zones = await db.dns_zones.find({}, {"_id": 0}).to_list(1000)
    
    for zone in zones:
        if isinstance(zone.get('created_at'), str):
            zone['created_at'] = datetime.fromisoformat(zone['created_at'])
        if isinstance(zone.get('updated_at'), str):
            zone['updated_at'] = datetime.fromisoformat(zone['updated_at'])
    
    return zones

@api_router.post("/zones", response_model=DNSZone)
async def create_zone(zone_data: DNSZoneCreate, current_user: User = Depends(get_current_user)):
    # Check if zone exists
    existing = await db.dns_zones.find_one({"domain": zone_data.domain}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Zone already exists")
    
    zone = DNSZone(**zone_data.model_dump(), created_by=current_user.username)
    
    doc = zone.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    
    await db.dns_zones.insert_one(doc)
    await log_activity(current_user.username, "CREATE", "ZONE", f"Created zone {zone.domain}")
    
    return zone

@api_router.put("/zones/{zone_id}", response_model=DNSZone)
async def update_zone(zone_id: str, zone_data: DNSZoneCreate, current_user: User = Depends(get_current_user)):
    existing = await db.dns_zones.find_one({"id": zone_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Zone not found")
    
    if isinstance(existing.get('created_at'), str):
        existing['created_at'] = datetime.fromisoformat(existing['created_at'])
    
    zone = DNSZone(
        **zone_data.model_dump(),
        id=zone_id,
        created_by=existing['created_by'],
        created_at=existing['created_at'],
        updated_at=datetime.now(timezone.utc)
    )
    
    doc = zone.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    
    await db.dns_zones.update_one({"id": zone_id}, {"$set": doc})
    await log_activity(current_user.username, "UPDATE", "ZONE", f"Updated zone {zone.domain}")
    
    return zone

@api_router.delete("/zones/{zone_id}")
async def delete_zone(zone_id: str, current_user: User = Depends(get_current_user)):
    zone = await db.dns_zones.find_one({"id": zone_id}, {"_id": 0})
    if not zone:
        raise HTTPException(status_code=404, detail="Zone not found")
    
    # Delete all records in this zone
    await db.dns_records.delete_many({"zone_id": zone_id})
    await db.dns_zones.delete_one({"id": zone_id})
    
    await log_activity(current_user.username, "DELETE", "ZONE", f"Deleted zone {zone['domain']}")
    
    return {"message": "Zone deleted successfully"}

# ==================== DNS Records Routes ====================

@api_router.get("/zones/{zone_id}/records", response_model=List[DNSRecord])
async def get_records(zone_id: str, current_user: User = Depends(get_current_user)):
    records = await db.dns_records.find({"zone_id": zone_id}, {"_id": 0}).to_list(1000)
    
    for record in records:
        if isinstance(record.get('created_at'), str):
            record['created_at'] = datetime.fromisoformat(record['created_at'])
        if isinstance(record.get('updated_at'), str):
            record['updated_at'] = datetime.fromisoformat(record['updated_at'])
    
    return records

@api_router.post("/zones/{zone_id}/records", response_model=DNSRecord)
async def create_record(zone_id: str, record_data: DNSRecordCreate, current_user: User = Depends(get_current_user)):
    # Check if zone exists
    zone = await db.dns_zones.find_one({"id": zone_id}, {"_id": 0})
    if not zone:
        raise HTTPException(status_code=404, detail="Zone not found")
    
    record = DNSRecord(**record_data.model_dump(), zone_id=zone_id, created_by=current_user.username)
    
    doc = record.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    
    await db.dns_records.insert_one(doc)
    await log_activity(current_user.username, "CREATE", "RECORD", f"Created {record.type} record {record.name} in zone {zone['domain']}")
    
    return record

@api_router.put("/zones/{zone_id}/records/{record_id}", response_model=DNSRecord)
async def update_record(zone_id: str, record_id: str, record_data: DNSRecordCreate, current_user: User = Depends(get_current_user)):
    existing = await db.dns_records.find_one({"id": record_id, "zone_id": zone_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Record not found")
    
    if isinstance(existing.get('created_at'), str):
        existing['created_at'] = datetime.fromisoformat(existing['created_at'])
    
    record = DNSRecord(
        **record_data.model_dump(),
        id=record_id,
        zone_id=zone_id,
        created_by=existing['created_by'],
        created_at=existing['created_at'],
        updated_at=datetime.now(timezone.utc)
    )
    
    doc = record.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    
    await db.dns_records.update_one({"id": record_id}, {"$set": doc})
    await log_activity(current_user.username, "UPDATE", "RECORD", f"Updated {record.type} record {record.name}")
    
    return record

@api_router.delete("/zones/{zone_id}/records/{record_id}")
async def delete_record(zone_id: str, record_id: str, current_user: User = Depends(get_current_user)):
    record = await db.dns_records.find_one({"id": record_id, "zone_id": zone_id}, {"_id": 0})
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    
    await db.dns_records.delete_one({"id": record_id})
    await log_activity(current_user.username, "DELETE", "RECORD", f"Deleted {record['type']} record {record['name']}")
    
    return {"message": "Record deleted successfully"}

# ==================== Logs Routes ====================

@api_router.get("/logs", response_model=List[ActivityLog])
async def get_logs(current_user: User = Depends(get_current_user)):
    logs = await db.activity_logs.find({}, {"_id": 0}).sort("timestamp", -1).to_list(500)
    
    for log in logs:
        if isinstance(log.get('timestamp'), str):
            log['timestamp'] = datetime.fromisoformat(log['timestamp'])
    
    return logs

@api_router.get("/logs/dns")
async def get_dns_logs(current_user: User = Depends(get_current_user)):
    # Mocked DNS logs
    mock_logs = [
        {"timestamp": (datetime.now(timezone.utc) - timedelta(minutes=i)).isoformat(), 
         "query": f"example{i}.com", 
         "type": random.choice(["A", "AAAA", "MX", "CNAME"]), 
         "response": random.choice(["192.168.1.1", "2001:db8::1", "mail.example.com"]),
         "status": random.choice(["SUCCESS", "SUCCESS", "SUCCESS", "NXDOMAIN"])}
        for i in range(50)
    ]
    return mock_logs

# ==================== Backups Routes ====================

@api_router.get("/backups", response_model=List[DNSBackup])
async def get_backups(current_user: User = Depends(get_current_user)):
    backups = await db.dns_backups.find({}, {"_id": 0, "zones_data": 0, "records_data": 0}).sort("created_at", -1).to_list(100)
    
    for backup in backups:
        if isinstance(backup.get('created_at'), str):
            backup['created_at'] = datetime.fromisoformat(backup['created_at'])
    
    return backups

@api_router.get("/backups/{backup_id}/download")
async def download_backup(backup_id: str, current_user: User = Depends(get_current_user)):
    from fastapi.responses import StreamingResponse
    import io
    import json
    
    backup = await db.dns_backups.find_one({"id": backup_id}, {"_id": 0})
    if not backup:
        raise HTTPException(status_code=404, detail="Backup not found")
    
    # Convert backup to JSON
    backup_json = json.dumps(backup, indent=2, default=str)
    
    # Create a file-like object
    file_like = io.BytesIO(backup_json.encode('utf-8'))
    
    await log_activity(current_user.username, "DOWNLOAD", "BACKUP", f"Downloaded backup {backup['name']}")
    
    return StreamingResponse(
        file_like,
        media_type="application/json",
        headers={
            "Content-Disposition": f"attachment; filename=backup_{backup_id}.json"
        }
    )

@api_router.post("/backups", response_model=DNSBackup)
async def create_backup(current_user: User = Depends(get_current_user)):
    zones_count = await db.dns_zones.count_documents({})
    records_count = await db.dns_records.count_documents({})
    
    backup = DNSBackup(
        name=f"Backup {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S')}",
        zones_count=zones_count,
        records_count=records_count,
        created_by=current_user.username
    )
    
    doc = backup.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    # Store actual data
    zones = await db.dns_zones.find({}, {"_id": 0}).to_list(1000)
    records = await db.dns_records.find({}, {"_id": 0}).to_list(10000)
    doc['zones_data'] = zones
    doc['records_data'] = records
    
    await db.dns_backups.insert_one(doc)
    await log_activity(current_user.username, "CREATE", "BACKUP", f"Created backup with {zones_count} zones and {records_count} records")
    
    return backup

@api_router.post("/backups/{backup_id}/restore")
async def restore_backup(backup_id: str, current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admins can restore backups")
    
    backup = await db.dns_backups.find_one({"id": backup_id}, {"_id": 0})
    if not backup:
        raise HTTPException(status_code=404, detail="Backup not found")
    
    # Clear existing data
    await db.dns_zones.delete_many({})
    await db.dns_records.delete_many({})
    
    # Restore data
    if backup.get('zones_data'):
        await db.dns_zones.insert_many(backup['zones_data'])
    if backup.get('records_data'):
        await db.dns_records.insert_many(backup['records_data'])
    
    await log_activity(current_user.username, "RESTORE", "BACKUP", f"Restored backup {backup['name']}")
    
    return {"message": "Backup restored successfully"}

# ==================== Stats Routes ====================

@api_router.get("/stats", response_model=DNSStats)
async def get_stats(current_user: User = Depends(get_current_user)):
    zones_count = await db.dns_zones.count_documents({})
    records_count = await db.dns_records.count_documents({})
    
    # Mocked stats
    total_queries = random.randint(10000, 50000)
    successful = int(total_queries * 0.95)
    
    return DNSStats(
        total_zones=zones_count,
        total_records=records_count,
        total_queries=total_queries,
        successful_queries=successful,
        failed_queries=total_queries - successful,
        avg_response_time=round(random.uniform(5, 25), 2)
    )

# ==================== User Management Routes (Admin) ====================

@api_router.get("/users", response_model=List[User])
async def get_users(current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    users = await db.users.find({}, {"_id": 0, "password": 0}).to_list(1000)
    
    for user in users:
        if isinstance(user.get('created_at'), str):
            user['created_at'] = datetime.fromisoformat(user['created_at'])
    
    return users

@api_router.put("/users/{user_id}/role")
async def update_user_role(user_id: str, role: Literal["admin", "user"], current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    await db.users.update_one({"id": user_id}, {"$set": {"role": role}})
    await log_activity(current_user.username, "UPDATE", "USER", f"Changed role of {user['username']} to {role}")
    
    return {"message": "User role updated successfully"}

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    await db.users.delete_one({"id": user_id})
    await log_activity(current_user.username, "DELETE", "USER", f"Deleted user {user['username']}")
    
    return {"message": "User deleted successfully"}

# ==================== System Info Route ====================

@api_router.get("/system/info")
async def get_system_info(current_user: User = Depends(get_current_user)):
    import platform
    import psutil
    
    # Get system information
    cpu_percent = psutil.cpu_percent(interval=1)
    memory = psutil.virtual_memory()
    disk = psutil.disk_usage('/')
    
    return {
        "hostname": platform.node(),
        "os": f"{platform.system()} {platform.release()}",
        "python_version": platform.python_version(),
        "cpu_usage": f"{cpu_percent}%",
        "memory_total": f"{memory.total / (1024**3):.1f} GB",
        "memory_used": f"{memory.used / (1024**3):.1f} GB",
        "memory_percent": f"{memory.percent}%",
        "disk_total": f"{disk.total / (1024**3):.1f} GB",
        "disk_used": f"{disk.used / (1024**3):.1f} GB",
        "disk_percent": f"{disk.percent}%",
        "uptime": "Demo Mode"
    }

# ==================== BIND Config Routes ====================

@api_router.get("/bind/config")
async def get_bind_config(current_user: User = Depends(get_current_user)):
    # Mocked BIND configuration
    zones = await db.dns_zones.find({}, {"_id": 0}).to_list(1000)
    
    config = "// BIND Configuration (Demo Mode)\n"
    config += "options {\n"
    config += "    directory \"/var/cache/bind\";\n"
    config += "    recursion yes;\n"
    config += "    allow-query { any; };\n"
    config += "};\n\n"
    
    for zone in zones:
        config += f"zone \"{zone['domain']}\" {{\n"
        config += "    type master;\n"
        config += f"    file \"/etc/bind/zones/{zone['domain']}.zone\";\n"
        config += "};\n\n"
    
    return {"config": config}

@api_router.post("/bind/restart")
async def restart_bind(current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admins can restart BIND")
    
    await log_activity(current_user.username, "RESTART", "BIND", "Restarted BIND DNS server (demo mode)")
    
    return {"message": "BIND DNS server restarted successfully (demo mode)"}

# Include the router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()