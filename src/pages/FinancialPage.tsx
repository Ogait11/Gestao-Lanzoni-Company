import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { formatCurrency, getDateRange } from '../lib/utils';
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Percent,
  Receipt,
  ShoppingCart,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { format, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function FinancialPage() {
  const [period, setPeriod] = useState('month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [summary, setSummary] = useState({
    totalRevenue: 0,
    totalCost: 0,
    totalProfit: 0,
    totalExpenses: 0,
    netProfit: 0,
    totalSales: 0,
  });
  const [chartData, setChartData] = useState<{ date: string; revenue: number; profit: number; expenses: number }[]>([]);

  useEffect(() => {
    loadFinancialData();
  }, [period, customStart, customEnd]);

  const getDateRangeFromPeriod = () => {
    if (period === 'custom' && customStart && customEnd) {
      return { start: new Date(customStart), end: new Date(customEnd + 'T23:59:59') };
    }
    return getDateRange(period);
  };

  const loadFinancialData = async () => {
    setIsLoading(true);
    try {
      const { start, end } = getDateRangeFromPeriod();

      // Load sales data
      const { data: sales } = await supabase
        .from('sales')
        .select('total_revenue, total_cost, total_profit, status')
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString());

      // Load expenses data
      const { data: expenses } = await supabase
        .from('expenses')
        .select('amount')
        .gte('date', start.toISOString().split('T')[0])
        .lte('date', end.toISOString().split('T')[0]);

      const filteredSales = sales?.filter(s => s.status !== 'cancelado') || [];
      const totalRevenue = filteredSales.reduce((sum, s) => sum + s.total_revenue, 0);
      const totalCost = filteredSales.reduce((sum, s) => sum + s.total_cost, 0);
      const totalProfit = filteredSales.reduce((sum, s) => sum + s.total_profit, 0);
      const totalExpenses = expenses?.reduce((sum, e) => sum + e.amount, 0) || 0;
      const netProfit = totalProfit - totalExpenses;
      const totalSalesCount = filteredSales.length;

      setSummary({
        totalRevenue,
        totalCost,
        totalProfit,
        totalExpenses,
        netProfit,
        totalSales: totalSalesCount,
      });

      // Load chart data
      await loadChartData(start, end);
    } catch (error) {
      console.error('Error loading financial data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadChartData = async (start: Date, end: Date) => {
    const data: { date: string; revenue: number; profit: number; expenses: number }[] = [];

    if (period === 'today') {
      // Hourly data for today
      for (let hour = 0; hour < 24; hour++) {
        const hourStart = new Date(start);
        hourStart.setHours(hour, 0, 0, 0);
        const hourEnd = new Date(hourStart);
        hourEnd.setHours(hour, 59, 59, 999);

        const { data: sales } = await supabase
          .from('sales')
          .select('total_revenue, total_profit, status')
          .gte('created_at', hourStart.toISOString())
          .lte('created_at', hourEnd.toISOString());

        const { data: expenses } = await supabase
          .from('expenses')
          .select('amount')
          .eq('date', hourStart.toISOString().split('T')[0]);

        data.push({
          date: `${hour}:00`,
          revenue: sales?.filter(s => s.status !== 'cancelado').reduce((sum, s) => sum + s.total_revenue, 0) || 0,
          profit: sales?.filter(s => s.status !== 'cancelado').reduce((sum, s) => sum + s.total_profit, 0) || 0,
          expenses: expenses?.reduce((sum, e) => sum + e.amount, 0) || 0,
        });
      }
    } else if (period === 'week' || period === 'month') {
      // Daily data
      const current = new Date(start);
      while (current <= end) {
        const dayStart = new Date(current);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(current);
        dayEnd.setHours(23, 59, 59, 999);

        const { data: sales } = await supabase
          .from('sales')
          .select('total_revenue, total_profit, status')
          .gte('created_at', dayStart.toISOString())
          .lte('created_at', dayEnd.toISOString());

        const { data: expenses } = await supabase
          .from('expenses')
          .select('amount')
          .eq('date', dayStart.toISOString().split('T')[0]);

        data.push({
          date: format(current, 'dd/MM'),
          revenue: sales?.filter(s => s.status !== 'cancelado').reduce((sum, s) => sum + s.total_revenue, 0) || 0,
          profit: sales?.filter(s => s.status !== 'cancelado').reduce((sum, s) => sum + s.total_profit, 0) || 0,
          expenses: expenses?.reduce((sum, e) => sum + e.amount, 0) || 0,
        });

        current.setDate(current.getDate() + 1);
      }
    } else {
      // Monthly data (last 12 months)
      for (let i = 11; i >= 0; i--) {
        const monthDate = subMonths(new Date(), i);
        const monthStart = startOfMonth(monthDate);
        const monthEnd = endOfMonth(monthDate);

        const { data: sales } = await supabase
          .from('sales')
          .select('total_revenue, total_profit, status')
          .gte('created_at', monthStart.toISOString())
          .lte('created_at', monthEnd.toISOString());

        const { data: expenses } = await supabase
          .from('expenses')
          .select('amount')
          .gte('date', monthStart.toISOString().split('T')[0])
          .lte('date', monthEnd.toISOString().split('T')[0]);

        data.push({
          date: format(monthDate, 'MMM', { locale: ptBR }),
          revenue: sales?.filter(s => s.status !== 'cancelado').reduce((sum, s) => sum + s.total_revenue, 0) || 0,
          profit: sales?.filter(s => s.status !== 'cancelado').reduce((sum, s) => sum + s.total_profit, 0) || 0,
          expenses: expenses?.reduce((sum, e) => sum + e.amount, 0) || 0,
        });
      }
    }

    setChartData(data);
  };

  const profitMargin = summary.totalRevenue > 0
    ? Math.round((summary.totalProfit / summary.totalRevenue) * 100)
    : 0;

  const netMargin = summary.totalRevenue > 0
    ? Math.round((summary.netProfit / summary.totalRevenue) * 100)
    : 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Financeiro</h1>
          <p className="text-gray-500 text-sm mt-1">Resumo financeiro completo</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="select w-auto"
          >
            <option value="today">Hoje</option>
            <option value="week">Esta semana</option>
            <option value="month">Este mês</option>
            <option value="year">Este ano</option>
            <option value="custom">Personalizado</option>
          </select>
        </div>
      </div>

      {/* Custom Date Range */}
      {period === 'custom' && (
        <div className="card p-4">
          <div className="flex flex-wrap gap-4">
            <div>
              <label className="label">Data Inicial</label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="label">Data Final</label>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="input"
              />
            </div>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card">
          <div className="flex items-start justify-between">
            <div className="p-2 rounded-lg bg-gold-100">
              <DollarSign className="w-5 h-5 text-gold-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-gray-900 mt-3">{formatCurrency(summary.totalRevenue)}</p>
          <p className="text-sm text-gray-500">Receita Total</p>
        </div>

        <div className="card">
          <div className="flex items-start justify-between">
            <div className="p-2 rounded-lg bg-green-100">
              <TrendingUp className="w-5 h-5 text-green-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-green-600 mt-3">{formatCurrency(summary.totalProfit)}</p>
          <p className="text-sm text-gray-500">Lucro Bruto</p>
          <p className="text-xs text-gray-400 mt-1">{profitMargin}% margem</p>
        </div>

        <div className="card">
          <div className="flex items-start justify-between">
            <div className="p-2 rounded-lg bg-red-100">
              <TrendingDown className="w-5 h-5 text-red-600" />
            </div>
          </div>
          <p className="text-2xl font-bold text-red-600 mt-3">{formatCurrency(summary.totalExpenses)}</p>
          <p className="text-sm text-gray-500">Despesas</p>
        </div>

        <div className="card">
          <div className="flex items-start justify-between">
            <div className="p-2 rounded-lg bg-blue-100">
              <Receipt className="w-5 h-5 text-blue-600" />
            </div>
          </div>
          <p className="text-2xl font-bold mt-3" style={{ color: summary.netProfit >= 0 ? '#16a34a' : '#dc2626' }}>
            {formatCurrency(summary.netProfit)}
          </p>
          <p className="text-sm text-gray-500">Lucro Liquido</p>
          <p className="text-xs text-gray-400 mt-1">{netMargin}% margem</p>
        </div>
      </div>

      {/* Additional Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <ShoppingCart className="w-5 h-5 text-gray-400" />
            <div>
              <p className="text-lg font-bold text-gray-900">{summary.totalSales}</p>
              <p className="text-xs text-gray-500">Vendas no periodo</p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <DollarSign className="w-5 h-5 text-gray-400" />
            <div>
              <p className="text-lg font-bold text-gray-900">
                {summary.totalSales > 0 ? formatCurrency(summary.totalRevenue / summary.totalSales) : formatCurrency(0)}
              </p>
              <p className="text-xs text-gray-500">Ticket medio</p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <Percent className="w-5 h-5 text-gray-400" />
            <div>
              <p className="text-lg font-bold text-gray-900">{profitMargin}%</p>
              <p className="text-xs text-gray-500">Margem bruta</p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <DollarSign className="w-5 h-5 text-gray-400" />
            <div>
              <p className="text-lg font-bold text-gray-900">{formatCurrency(summary.totalCost)}</p>
              <p className="text-xs text-gray-500">Custo total</p>
            </div>
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="card">
        <h3 className="font-semibold text-gray-900 mb-6">Evolucao Financeira</h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#6b7280" />
              <YAxis
                tick={{ fontSize: 12 }}
                stroke="#6b7280"
                tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                formatter={(value) => formatCurrency(value as number)}
                contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb' }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#f59e0b"
                fill="url(#colorRevenue)"
                strokeWidth={2}
                name="Receita"
              />
              <Area
                type="monotone"
                dataKey="profit"
                stroke="#10b981"
                fill="url(#colorProfit)"
                strokeWidth={2}
                name="Lucro"
              />
              <Area
                type="monotone"
                dataKey="expenses"
                stroke="#ef4444"
                fill="url(#colorExpenses)"
                strokeWidth={2}
                name="Despesas"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
