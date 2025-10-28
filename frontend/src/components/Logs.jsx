import { useState, useEffect } from "react";
import { api } from "@/App";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

export default function Logs({ user }) {
  const [activityLogs, setActivityLogs] = useState([]);
  const [dnsLogs, setDnsLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    try {
      const [activity, dns] = await Promise.all([
        api.get("/logs"),
        api.get("/logs/dns"),
      ]);
      setActivityLogs(activity.data);
      setDnsLogs(dns.data);
    } catch (err) {
      console.error("Failed to load logs", err);
    } finally {
      setLoading(false);
    }
  };

  const filteredActivityLogs = activityLogs.filter(
    (log) =>
      log.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.resource.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredDnsLogs = dnsLogs.filter(
    (log) =>
      log.query.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.type.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getActionColor = (action) => {
    switch (action) {
      case "CREATE":
        return "badge-green";
      case "UPDATE":
        return "badge-blue";
      case "DELETE":
        return "badge-red";
      case "LOGIN":
        return "badge-purple";
      default:
        return "badge-yellow";
    }
  };

  const getStatusColor = (status) => {
    return status === "SUCCESS" ? "badge-green" : "badge-red";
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
        <div>
          <h1 className="text-4xl font-bold text-slate-800 mb-2">Logs</h1>
          <p className="text-slate-600">Monitor activity and DNS server logs</p>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <Input
            data-testid="log-search-input"
            placeholder="Search logs..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>

        <Tabs defaultValue="activity" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="activity" data-testid="activity-logs-tab">Activity Logs</TabsTrigger>
            <TabsTrigger value="dns" data-testid="dns-logs-tab">DNS Logs</TabsTrigger>
          </TabsList>

          <TabsContent value="activity" className="space-y-4 mt-6">
            <Card className="border-0 shadow-lg" data-testid="activity-logs-card">
              <CardHeader>
                <CardTitle>Activity Logs</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-[600px] overflow-y-auto">
                  {filteredActivityLogs.map((log) => (
                    <div
                      key={log.id}
                      data-testid={`activity-log-${log.id}`}
                      className="p-4 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className={`badge ${getActionColor(log.action)}`}>{log.action}</span>
                          <span className="badge badge-blue">{log.resource}</span>
                        </div>
                        <span className="text-xs text-slate-500">
                          {new Date(log.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-sm text-slate-800 mb-1">
                        <strong>User:</strong> {log.user}
                      </div>
                      <div className="text-sm text-slate-600">{log.details}</div>
                    </div>
                  ))}
                  {filteredActivityLogs.length === 0 && (
                    <p className="text-center text-slate-600 py-8">No activity logs found.</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="dns" className="space-y-4 mt-6">
            <Card className="border-0 shadow-lg" data-testid="dns-logs-card">
              <CardHeader>
                <CardTitle>DNS Query Logs (Demo Mode)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-[600px] overflow-y-auto">
                  {filteredDnsLogs.map((log, idx) => (
                    <div
                      key={idx}
                      data-testid={`dns-log-${idx}`}
                      className="p-4 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="badge badge-blue">{log.type}</span>
                          <span className={`badge ${getStatusColor(log.status)}`}>{log.status}</span>
                        </div>
                        <span className="text-xs text-slate-500">
                          {new Date(log.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-sm text-slate-800 mb-1">
                        <strong>Query:</strong> {log.query}
                      </div>
                      <div className="text-sm text-slate-600">
                        <strong>Response:</strong> {log.response}
                      </div>
                    </div>
                  ))}
                  {filteredDnsLogs.length === 0 && (
                    <p className="text-center text-slate-600 py-8">No DNS logs found.</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}