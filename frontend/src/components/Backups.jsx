import { useState, useEffect } from "react";
import { api } from "@/App";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Plus, Download, RotateCcw, Archive } from "lucide-react";

export default function Backups({ user }) {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadBackups();
  }, []);

  const loadBackups = async () => {
    try {
      const res = await api.get("/backups");
      setBackups(res.data);
    } catch (err) {
      toast.error("Failed to load backups");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBackup = async () => {
    setCreating(true);
    try {
      await api.post("/backups");
      toast.success("Backup created successfully");
      loadBackups();
    } catch (err) {
      toast.error("Failed to create backup");
    } finally {
      setCreating(false);
    }
  };

  const handleRestoreBackup = async (backupId, backupName) => {
    if (!window.confirm(`Restore backup "${backupName}"? This will replace all current zones and records.`)) {
      return;
    }
    try {
      await api.post(`/backups/${backupId}/restore`);
      toast.success("Backup restored successfully");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to restore backup");
    }
  };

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
            <h1 className="text-4xl font-bold text-slate-800 mb-2">Backups</h1>
            <p className="text-slate-600">Create and restore DNS configuration backups</p>
          </div>
          <Button
            data-testid="create-backup-button"
            onClick={handleCreateBackup}
            disabled={creating}
            className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white shadow-lg"
          >
            <Plus className="w-4 h-4 mr-2" />
            {creating ? "Creating..." : "Create Backup"}
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {backups.length === 0 ? (
            <Card className="border-0 shadow-lg col-span-full">
              <CardContent className="py-12 text-center">
                <Archive className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                <p className="text-slate-600">No backups found. Create your first backup to get started.</p>
              </CardContent>
            </Card>
          ) : (
            backups.map((backup) => (
              <Card key={backup.id} data-testid={`backup-card-${backup.id}`} className="border-0 shadow-lg card-hover">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Archive className="w-5 h-5 text-blue-500" />
                    Backup
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <div className="text-sm text-slate-600 mb-1">Name</div>
                    <div className="font-medium text-slate-800">{backup.name}</div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-slate-600 mb-1">Zones</div>
                      <div className="font-bold text-2xl text-blue-600">{backup.zones_count}</div>
                    </div>
                    <div>
                      <div className="text-sm text-slate-600 mb-1">Records</div>
                      <div className="font-bold text-2xl text-emerald-600">{backup.records_count}</div>
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-slate-600 mb-1">Created by</div>
                    <div className="font-medium text-slate-800">{backup.created_by}</div>
                  </div>
                  <div>
                    <div className="text-sm text-slate-600 mb-1">Created at</div>
                    <div className="text-sm text-slate-700">
                      {new Date(backup.created_at).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex gap-2 pt-2">
                    {user?.role === "admin" && (
                      <Button
                        data-testid={`restore-backup-${backup.id}`}
                        onClick={() => handleRestoreBackup(backup.id, backup.name)}
                        className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white"
                        size="sm"
                      >
                        <RotateCcw className="w-4 h-4 mr-2" />
                        Restore
                      </Button>
                    )}
                    <Button
                      data-testid={`download-backup-${backup.id}`}
                      variant="outline"
                      className="flex-1"
                      size="sm"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {user?.role !== "admin" && backups.length > 0 && (
          <Card className="border-0 shadow-lg bg-amber-50">
            <CardContent className="py-4">
              <p className="text-sm text-amber-800">
                <strong>Note:</strong> Only administrators can restore backups.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  );
}