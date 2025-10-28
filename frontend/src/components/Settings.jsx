import { useState } from "react";
import { api } from "@/App";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { RefreshCw, FileText } from "lucide-react";

export default function Settings({ user }) {
  const [bindConfig, setBindConfig] = useState("");
  const [loading, setLoading] = useState(false);
  const [restarting, setRestarting] = useState(false);

  const loadBindConfig = async () => {
    setLoading(true);
    try {
      const res = await api.get("/bind/config");
      setBindConfig(res.data.config);
    } catch (err) {
      toast.error("Failed to load BIND configuration");
    } finally {
      setLoading(false);
    }
  };

  const handleRestartBind = async () => {
    if (!window.confirm("Restart BIND DNS server?")) return;
    setRestarting(true);
    try {
      await api.post("/bind/restart");
      toast.success("BIND DNS server restarted successfully (demo mode)");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to restart BIND");
    } finally {
      setRestarting(false);
    }
  };

  return (
    <Layout user={user}>
      <div className="space-y-6 fade-in">
        <div>
          <h1 className="text-4xl font-bold text-slate-800 mb-2">Settings</h1>
          <p className="text-slate-600">Manage DNS server configuration and settings</p>
        </div>

        <Tabs defaultValue="bind" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="bind" data-testid="bind-config-tab">BIND Configuration</TabsTrigger>
            <TabsTrigger value="server" data-testid="server-control-tab">Server Control</TabsTrigger>
          </TabsList>

          <TabsContent value="bind" className="mt-6">
            <Card className="border-0 shadow-lg" data-testid="bind-config-card">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="w-5 h-5" />
                    BIND Configuration (Demo Mode)
                  </CardTitle>
                  <Button
                    data-testid="load-bind-config-button"
                    onClick={loadBindConfig}
                    disabled={loading}
                    variant="outline"
                  >
                    {loading ? "Loading..." : "Load Config"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {bindConfig ? (
                  <div className="relative">
                    <pre
                      data-testid="bind-config-content"
                      className="bg-slate-900 text-green-400 p-6 rounded-lg overflow-x-auto text-sm font-mono max-h-[500px] overflow-y-auto"
                    >
                      {bindConfig}
                    </pre>
                  </div>
                ) : (
                  <p className="text-center text-slate-600 py-8">
                    Click "Load Config" to view the BIND configuration
                  </p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="server" className="mt-6">
            <div className="space-y-6">
              <Card className="border-0 shadow-lg" data-testid="server-control-card">
                <CardHeader>
                  <CardTitle>DNS Server Control</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="p-4 bg-slate-50 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <h3 className="font-semibold text-slate-800">BIND DNS Server</h3>
                        <p className="text-sm text-slate-600">Restart the DNS server to apply configuration changes</p>
                      </div>
                      <span className="badge badge-green">Running</span>
                    </div>
                  </div>
                  {user?.role === "admin" ? (
                    <Button
                      data-testid="restart-bind-button"
                      onClick={handleRestartBind}
                      disabled={restarting}
                      className="w-full bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white shadow-lg"
                    >
                      <RefreshCw className={`w-4 h-4 mr-2 ${restarting ? 'animate-spin' : ''}`} />
                      {restarting ? "Restarting..." : "Restart BIND Server"}
                    </Button>
                  ) : (
                    <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                      <p className="text-sm text-amber-800">
                        Only administrators can restart the BIND server.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="border-0 shadow-lg" data-testid="system-info-card">
                <CardHeader>
                  <CardTitle>System Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                    <span className="text-slate-600">Mode</span>
                    <span className="badge badge-yellow">Demo</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                    <span className="text-slate-600">DNS Operations</span>
                    <span className="badge badge-blue">Mocked</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                    <span className="text-slate-600">Security</span>
                    <span className="badge badge-green">HTTPS Enabled</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                    <span className="text-slate-600">Authentication</span>
                    <span className="badge badge-purple">JWT</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}