import { useState, useEffect } from "react";
import { api } from "@/App";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Trash2, Edit, ChevronDown, ChevronRight, Search } from "lucide-react";

export default function Zones({ user }) {
  const [zones, setZones] = useState([]);
  const [records, setRecords] = useState({});
  const [loading, setLoading] = useState(true);
  const [expandedZone, setExpandedZone] = useState(null);
  const [showZoneDialog, setShowZoneDialog] = useState(false);
  const [showRecordDialog, setShowRecordDialog] = useState(false);
  const [editingZone, setEditingZone] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [selectedZone, setSelectedZone] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [zoneForm, setZoneForm] = useState({
    domain: "",
    email: "",
    refresh: 86400,
    retry: 7200,
    expire: 3600000,
    ttl: 3600,
  });
  const [recordForm, setRecordForm] = useState({
    name: "",
    type: "A",
    value: "",
    ttl: 3600,
    priority: null,
  });

  useEffect(() => {
    loadZones();
  }, []);

  const loadZones = async () => {
    try {
      const res = await api.get("/zones");
      setZones(res.data);
    } catch (err) {
      toast.error("Failed to load zones");
    } finally {
      setLoading(false);
    }
  };

  const loadRecords = async (zoneId) => {
    try {
      const res = await api.get(`/zones/${zoneId}/records`);
      setRecords({ ...records, [zoneId]: res.data });
    } catch (err) {
      toast.error("Failed to load records");
    }
  };

  const handleZoneSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingZone) {
        await api.put(`/zones/${editingZone.id}`, zoneForm);
        toast.success("Zone updated successfully");
      } else {
        await api.post("/zones", zoneForm);
        toast.success("Zone created successfully");
      }
      setShowZoneDialog(false);
      setEditingZone(null);
      setZoneForm({ domain: "", email: "", refresh: 86400, retry: 7200, expire: 3600000, ttl: 3600 });
      loadZones();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Operation failed");
    }
  };

  const handleRecordSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingRecord) {
        await api.put(`/zones/${selectedZone}/records/${editingRecord.id}`, recordForm);
        toast.success("Record updated successfully");
      } else {
        await api.post(`/zones/${selectedZone}/records`, recordForm);
        toast.success("Record created successfully");
      }
      setShowRecordDialog(false);
      setEditingRecord(null);
      setRecordForm({ name: "", type: "A", value: "", ttl: 3600, priority: null });
      loadRecords(selectedZone);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Operation failed");
    }
  };

  const handleDeleteZone = async (zone) => {
    if (!window.confirm(`Delete zone ${zone.domain}?`)) return;
    try {
      await api.delete(`/zones/${zone.id}`);
      toast.success("Zone deleted successfully");
      loadZones();
    } catch (err) {
      toast.error("Failed to delete zone");
    }
  };

  const handleDeleteRecord = async (zoneId, record) => {
    if (!window.confirm(`Delete record ${record.name}?`)) return;
    try {
      await api.delete(`/zones/${zoneId}/records/${record.id}`);
      toast.success("Record deleted successfully");
      loadRecords(zoneId);
    } catch (err) {
      toast.error("Failed to delete record");
    }
  };

  const toggleZone = (zoneId) => {
    if (expandedZone === zoneId) {
      setExpandedZone(null);
    } else {
      setExpandedZone(zoneId);
      if (!records[zoneId]) {
        loadRecords(zoneId);
      }
    }
  };

  const openZoneDialog = (zone = null) => {
    if (zone) {
      setEditingZone(zone);
      setZoneForm({
        domain: zone.domain,
        email: zone.email,
        refresh: zone.refresh,
        retry: zone.retry,
        expire: zone.expire,
        ttl: zone.ttl,
      });
    } else {
      setEditingZone(null);
      setZoneForm({ domain: "", email: "", refresh: 86400, retry: 7200, expire: 3600000, ttl: 3600 });
    }
    setShowZoneDialog(true);
  };

  const openRecordDialog = (zoneId, record = null) => {
    setSelectedZone(zoneId);
    if (record) {
      setEditingRecord(record);
      setRecordForm({
        name: record.name,
        type: record.type,
        value: record.value,
        ttl: record.ttl,
        priority: record.priority,
      });
    } else {
      setEditingRecord(null);
      setRecordForm({ name: "", type: "A", value: "", ttl: 3600, priority: null });
    }
    setShowRecordDialog(true);
  };

  const filteredZones = zones.filter((zone) =>
    zone.domain.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <Layout user={user}>
        <div className="flex items-center justify-center h-64">
          <div className="text-slate-600">Loading...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout user={user}>
      <div className="space-y-6 fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold text-slate-800 mb-2">DNS Zones</h1>
            <p className="text-slate-600">Manage your domain zones and records</p>
          </div>
          <Dialog open={showZoneDialog} onOpenChange={setShowZoneDialog}>
            <DialogTrigger asChild>
              <Button
                data-testid="add-zone-button"
                onClick={() => openZoneDialog()}
                className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white shadow-lg"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Zone
              </Button>
            </DialogTrigger>
            <DialogContent data-testid="zone-dialog">
              <DialogHeader>
                <DialogTitle>{editingZone ? "Edit Zone" : "Create New Zone"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleZoneSubmit} className="space-y-4">
                <div>
                  <Label>Domain</Label>
                  <Input
                    data-testid="zone-domain-input"
                    placeholder="example.com"
                    value={zoneForm.domain}
                    onChange={(e) => setZoneForm({ ...zoneForm, domain: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label>Email</Label>
                  <Input
                    data-testid="zone-email-input"
                    type="email"
                    placeholder="admin@example.com"
                    value={zoneForm.email}
                    onChange={(e) => setZoneForm({ ...zoneForm, email: e.target.value })}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Refresh</Label>
                    <Input
                      data-testid="zone-refresh-input"
                      type="number"
                      value={zoneForm.refresh}
                      onChange={(e) => setZoneForm({ ...zoneForm, refresh: parseInt(e.target.value) })}
                    />
                  </div>
                  <div>
                    <Label>Retry</Label>
                    <Input
                      data-testid="zone-retry-input"
                      type="number"
                      value={zoneForm.retry}
                      onChange={(e) => setZoneForm({ ...zoneForm, retry: parseInt(e.target.value) })}
                    />
                  </div>
                  <div>
                    <Label>Expire</Label>
                    <Input
                      data-testid="zone-expire-input"
                      type="number"
                      value={zoneForm.expire}
                      onChange={(e) => setZoneForm({ ...zoneForm, expire: parseInt(e.target.value) })}
                    />
                  </div>
                  <div>
                    <Label>TTL</Label>
                    <Input
                      data-testid="zone-ttl-input"
                      type="number"
                      value={zoneForm.ttl}
                      onChange={(e) => setZoneForm({ ...zoneForm, ttl: parseInt(e.target.value) })}
                    />
                  </div>
                </div>
                <Button type="submit" data-testid="zone-submit-button" className="w-full bg-gradient-to-r from-blue-500 to-cyan-500">
                  {editingZone ? "Update Zone" : "Create Zone"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              data-testid="zone-search-input"
              placeholder="Search zones..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        <div className="space-y-4">
          {filteredZones.length === 0 ? (
            <Card className="border-0 shadow-lg">
              <CardContent className="py-12 text-center">
                <p className="text-slate-600">No zones found. Create your first zone to get started.</p>
              </CardContent>
            </Card>
          ) : (
            filteredZones.map((zone) => (
              <Card key={zone.id} data-testid={`zone-card-${zone.domain}`} className="border-0 shadow-lg card-hover">
                <CardHeader className="cursor-pointer" onClick={() => toggleZone(zone.id)}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {expandedZone === zone.id ? (
                        <ChevronDown className="w-5 h-5 text-slate-600" />
                      ) : (
                        <ChevronRight className="w-5 h-5 text-slate-600" />
                      )}
                      <div>
                        <CardTitle className="text-lg">{zone.domain}</CardTitle>
                        <p className="text-sm text-slate-600">{zone.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        data-testid={`edit-zone-${zone.domain}`}
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          openZoneDialog(zone);
                        }}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        data-testid={`delete-zone-${zone.domain}`}
                        size="sm"
                        variant="outline"
                        className="text-red-600 hover:bg-red-50"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteZone(zone);
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                {expandedZone === zone.id && (
                  <CardContent className="pt-0">
                    <div className="border-t pt-4">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-semibold text-slate-800">DNS Records</h3>
                        <Dialog open={showRecordDialog} onOpenChange={setShowRecordDialog}>
                          <DialogTrigger asChild>
                            <Button
                              data-testid={`add-record-${zone.domain}`}
                              size="sm"
                              onClick={() => openRecordDialog(zone.id)}
                              className="bg-gradient-to-r from-emerald-500 to-teal-500 text-white"
                            >
                              <Plus className="w-4 h-4 mr-2" />
                              Add Record
                            </Button>
                          </DialogTrigger>
                          <DialogContent data-testid="record-dialog">
                            <DialogHeader>
                              <DialogTitle>{editingRecord ? "Edit Record" : "Create New Record"}</DialogTitle>
                            </DialogHeader>
                            <form onSubmit={handleRecordSubmit} className="space-y-4">
                              <div>
                                <Label>Name</Label>
                                <Input
                                  data-testid="record-name-input"
                                  placeholder="www or @ for root"
                                  value={recordForm.name}
                                  onChange={(e) => setRecordForm({ ...recordForm, name: e.target.value })}
                                  required
                                />
                              </div>
                              <div>
                                <Label>Type</Label>
                                <select
                                  data-testid="record-type-select"
                                  value={recordForm.type}
                                  onChange={(e) => setRecordForm({ ...recordForm, type: e.target.value })}
                                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                  <option value="A">A</option>
                                  <option value="AAAA">AAAA</option>
                                  <option value="CNAME">CNAME</option>
                                  <option value="MX">MX</option>
                                  <option value="TXT">TXT</option>
                                  <option value="NS">NS</option>
                                  <option value="PTR">PTR</option>
                                  <option value="SRV">SRV</option>
                                  <option value="SOA">SOA</option>
                                </select>
                              </div>
                              <div>
                                <Label>Value</Label>
                                <Input
                                  data-testid="record-value-input"
                                  placeholder="192.168.1.1 or target.example.com"
                                  value={recordForm.value}
                                  onChange={(e) => setRecordForm({ ...recordForm, value: e.target.value })}
                                  required
                                />
                              </div>
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <Label>TTL</Label>
                                  <Input
                                    data-testid="record-ttl-input"
                                    type="number"
                                    value={recordForm.ttl}
                                    onChange={(e) => setRecordForm({ ...recordForm, ttl: parseInt(e.target.value) })}
                                  />
                                </div>
                                {(recordForm.type === "MX" || recordForm.type === "SRV") && (
                                  <div>
                                    <Label>Priority</Label>
                                    <Input
                                      data-testid="record-priority-input"
                                      type="number"
                                      value={recordForm.priority || ""}
                                      onChange={(e) =>
                                        setRecordForm({ ...recordForm, priority: parseInt(e.target.value) || null })
                                      }
                                    />
                                  </div>
                                )}
                              </div>
                              <Button type="submit" data-testid="record-submit-button" className="w-full bg-gradient-to-r from-emerald-500 to-teal-500">
                                {editingRecord ? "Update Record" : "Create Record"}
                              </Button>
                            </form>
                          </DialogContent>
                        </Dialog>
                      </div>

                      {records[zone.id] && records[zone.id].length > 0 ? (
                        <div className="space-y-2">
                          {records[zone.id].map((record) => (
                            <div
                              key={record.id}
                              data-testid={`record-${record.name}-${record.type}`}
                              className="p-4 bg-slate-50 rounded-lg flex items-center justify-between"
                            >
                              <div className="flex-1 grid grid-cols-4 gap-4">
                                <div>
                                  <div className="text-xs text-slate-500">Name</div>
                                  <div className="font-medium text-slate-800">{record.name}</div>
                                </div>
                                <div>
                                  <div className="text-xs text-slate-500">Type</div>
                                  <div className="badge badge-blue">{record.type}</div>
                                </div>
                                <div>
                                  <div className="text-xs text-slate-500">Value</div>
                                  <div className="font-medium text-slate-800 truncate">{record.value}</div>
                                </div>
                                <div>
                                  <div className="text-xs text-slate-500">TTL</div>
                                  <div className="font-medium text-slate-800">{record.ttl}s</div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 ml-4">
                                <Button
                                  data-testid={`edit-record-${record.name}-${record.type}`}
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openRecordDialog(zone.id, record)}
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button
                                  data-testid={`delete-record-${record.name}-${record.type}`}
                                  size="sm"
                                  variant="outline"
                                  className="text-red-600 hover:bg-red-50"
                                  onClick={() => handleDeleteRecord(zone.id, record)}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-center text-slate-600 py-8">No records yet. Add your first record.</p>
                      )}
                    </div>
                  </CardContent>
                )}
              </Card>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}