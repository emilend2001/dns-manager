import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/App";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Server, Database, Activity, TrendingUp, Clock, CheckCircle } from "lucide-react";

export default function Dashboard({ user }) {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const res = await api.get("/stats");
      setStats(res.data);
    } catch (err) {
      console.error("Failed to load stats", err);
    } finally {
      setLoading(false);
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

  const statCards = [
    {
      title: "Total Zones",
      value: stats?.total_zones || 0,
      icon: Server,
      color: "from-blue-500 to-cyan-500",
      bgColor: "bg-blue-50",
    },
    {
      title: "Total Records",
      value: stats?.total_records || 0,
      icon: Database,
      color: "from-emerald-500 to-teal-500",
      bgColor: "bg-emerald-50",
    },
    {
      title: "Total Queries",
      value: stats?.total_queries?.toLocaleString() || 0,
      icon: Activity,
      color: "from-violet-500 to-purple-500",
      bgColor: "bg-violet-50",
    },
    {
      title: "Success Rate",
      value: stats?.total_queries
        ? `${((stats.successful_queries / stats.total_queries) * 100).toFixed(1)}%`
        : "0%",
      icon: CheckCircle,
      color: "from-green-500 to-emerald-500",
      bgColor: "bg-green-50",
    },
    {
      title: "Avg Response Time",
      value: `${stats?.avg_response_time || 0}ms`,
      icon: Clock,
      color: "from-amber-500 to-orange-500",
      bgColor: "bg-amber-50",
    },
    {
      title: "Failed Queries",
      value: stats?.failed_queries?.toLocaleString() || 0,
      icon: TrendingUp,
      color: "from-rose-500 to-pink-500",
      bgColor: "bg-rose-50",
    },
  ];

  return (
    <Layout user={user}>
      <div className="space-y-8 fade-in">
        <div>
          <h1 className="text-4xl font-bold text-slate-800 mb-2">Dashboard</h1>
          <p className="text-slate-600">Welcome back, {user?.username}!</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {statCards.map((stat, idx) => {
            const Icon = stat.icon;
            return (
              <Card
                key={idx}
                data-testid={`stat-card-${stat.title.toLowerCase().replace(/ /g, '-')}`}
                className="card-hover border-0 shadow-lg bg-white overflow-hidden"
                style={{ animationDelay: `${idx * 0.1}s` }}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-medium text-slate-600">
                      {stat.title}
                    </CardTitle>
                    <div className={`w-10 h-10 ${stat.bgColor} rounded-xl flex items-center justify-center`}>
                      <Icon className={`w-5 h-5 bg-gradient-to-br ${stat.color} bg-clip-text text-transparent`} style={{ WebkitTextFillColor: 'transparent' }} />
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-slate-800">{stat.value}</div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border-0 shadow-lg bg-white" data-testid="quick-actions-card">
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <button
                data-testid="create-zone-button"
                onClick={() => navigate("/zones")}
                className="w-full p-4 text-left rounded-xl bg-gradient-to-br from-blue-50 to-cyan-50 hover:from-blue-100 hover:to-cyan-100 border border-blue-200 transition-colors"
              >
                <div className="font-semibold text-slate-800">Create DNS Zone</div>
                <div className="text-sm text-slate-600">Add a new domain zone</div>
              </button>
              <button
                data-testid="view-logs-button"
                onClick={() => navigate("/logs")}
                className="w-full p-4 text-left rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 hover:from-emerald-100 hover:to-teal-100 border border-emerald-200 transition-colors"
              >
                <div className="font-semibold text-slate-800">View Logs</div>
                <div className="text-sm text-slate-600">Check activity and DNS logs</div>
              </button>
              <button
                data-testid="create-backup-button"
                onClick={() => navigate("/backups")}
                className="w-full p-4 text-left rounded-xl bg-gradient-to-br from-violet-50 to-purple-50 hover:from-violet-100 hover:to-purple-100 border border-violet-200 transition-colors"
              >
                <div className="font-semibold text-slate-800">Create Backup</div>
                <div className="text-sm text-slate-600">Backup your DNS configuration</div>
              </button>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg bg-white" data-testid="system-info-card">
            <CardHeader>
              <CardTitle>System Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                <span className="text-slate-600">User Role</span>
                <span className={`badge ${user?.role === 'admin' ? 'badge-purple' : 'badge-blue'}`}>
                  {user?.role}
                </span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                <span className="text-slate-600">Mode</span>
                <span className="badge badge-yellow">Demo</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                <span className="text-slate-600">DNS Server</span>
                <span className="badge badge-green">Running</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                <span className="text-slate-600">Last Updated</span>
                <span className="text-slate-700 font-medium">
                  {new Date().toLocaleDateString()}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}