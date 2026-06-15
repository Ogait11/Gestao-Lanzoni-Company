import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  formatCurrency,
  formatDate,
  platformLabels,
  exportToCSV,
  expenseCategoryLabels,
} from '../lib/utils';
import type { Sale, Expense } from '../types';
import {
  FileText,
  Download,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { format, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';

type ReportType = 'sales' | 'revenue' | 'profit' | 'expenses' | 'products' | 'platforms';

export default function ReportsPage() {
  const [reportType, setReportType] = useState<ReportType>('sales');
  const [period, setPeriod] = useState('month');
  const [isLoading, setIsLoading] = useState(false);
  const [reportData, setReportData] = useState<unknown[]>([]);
  const [chartData, setChartData] = useState<unknown[]>([]);

  useEffect(() => {
    loadReport();
  }, [reportType, period]);

  const getDateRange = () => {
    const now = new Date();
    switch (period) {
      case 'today':
        return { start: new Date(now.setHours(0, 0, 0, 0)), end: new Date(now.setHours(23, 59, 59, 999)) };
      case 'week': {
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - now.getDay());
        return { start: weekStart, end: now };
      }
      case 'month':
        return { start: startOfMonth(now), end: endOfMonth(now) };
      case 'year': {
        const yearStart = new Date(now.getFullYear(), 0, 1);
        return { start: yearStart, end: now };
      }
      default:
        return { start: startOfMonth(now), end: endOfMonth(now) };
    }
  };

  const loadReport = async () => {
    setIsLoading(true);
    try {
      const { start, end } = getDateRange();

      switch (reportType) {
        case 'sales':
          await loadSalesReport(start, end);
          break;
        case 'revenue':
          await loadRevenueReport(start, end);
          break;
        case 'profit':
          await loadProfitReport(start, end);
          break;
        case 'expenses':
          await loadExpensesReport(start, end);
          break;
        case 'products':
          await loadProductsReport(start, end);
          break;
        case 'platforms':
          await loadPlatformsReport(start, end);
          break;
      }
    } catch (error) {
      console.error('Error loading report:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadSalesReport = async (start: Date, end: Date) => {
    const { data: sales } = await supabase
      .from('sales')
      .select('*')
      .gte('created_at', start.toISOString())
      .lte('created_at', end.toISOString())
      .neq('status', 'cancelado')
      .order('created_at', { ascending: false });

    const report = (sales || []).map((s: Sale) => ({
      'Numero da Venda': s.sale_number,
      'Cliente': s.customer_name || '-',
      'Data': formatDate(s.created_at),
      'Plataforma': platformLabels[s.platform],
      'Status': s.status === 'pago' ? 'Pago' : 'Pendente',
      'Receita': s.total_revenue,
      'Custo': s.total_cost,
      'Lucro': s.total_profit,
      'Margem (%)': s.profit_margin,
    }));

    setReportData(report);

    // Monthly chart data
    const monthlyData = [];
    for (let i = 5; i >= 0; i--) {
      const monthDate = subMonths(new Date(), i);
      const monthStart = startOfMonth(monthDate);
      const monthEnd = endOfMonth(monthDate);

      const { count } = await supabase
        .from('sales')
        .select('*', { count: 'exact', head: true })
        .neq('status', 'cancelado')
        .gte('created_at', monthStart.toISOString())
        .lte('created_at', monthEnd.toISOString());

      monthlyData.push({
        month: format(monthDate, 'MMM', { locale: ptBR }),
        vendas: count || 0,
      });
    }
    setChartData(monthlyData);
  };

  const loadRevenueReport = async (start: Date, end: Date) => {
    const { data: sales } = await supabase
      .from('sales')
      .select('*')
      .gte('created_at', start.toISOString())
      .lte('created_at', end.toISOString())
      .neq('status', 'cancelado')
      .order('created_at', { ascending: false });

    const report = (sales || []).map((s: Sale) => ({
      'Numero da Venda': s.sale_number,
      'Cliente': s.customer_name || '-',
      'Data': formatDate(s.created_at),
      'Plataforma': platformLabels[s.platform],
      'Receita': s.total_revenue,
    }));

    setReportData(report);

    // Monthly chart data
    const monthlyData = [];
    for (let i = 5; i >= 0; i--) {
      const monthDate = subMonths(new Date(), i);
      const monthStart = startOfMonth(monthDate);
      const monthEnd = endOfMonth(monthDate);

      const { data: monthSales } = await supabase
        .from('sales')
        .select('total_revenue, status')
        .neq('status', 'cancelado')
        .gte('created_at', monthStart.toISOString())
        .lte('created_at', monthEnd.toISOString());

      const total = (monthSales || []).reduce((sum, s) => sum + s.total_revenue, 0);

      monthlyData.push({
        month: format(monthDate, 'MMM', { locale: ptBR }),
        receita: total,
      });
    }
    setChartData(monthlyData);
  };

  const loadProfitReport = async (start: Date, end: Date) => {
    const { data: sales } = await supabase
      .from('sales')
      .select('*')
      .gte('created_at', start.toISOString())
      .lte('created_at', end.toISOString())
      .neq('status', 'cancelado')
      .order('created_at', { ascending: false });

    const report = (sales || []).map((s: Sale) => ({
      'Numero da Venda': s.sale_number,
      'Cliente': s.customer_name || '-',
      'Data': formatDate(s.created_at),
      'Receita': s.total_revenue,
      'Custo': s.total_cost,
      'Lucro': s.total_profit,
      'Margem (%)': s.profit_margin,
    }));

    setReportData(report);

    // Monthly chart data
    const monthlyData = [];
    for (let i = 5; i >= 0; i--) {
      const monthDate = subMonths(new Date(), i);
      const monthStart = startOfMonth(monthDate);
      const monthEnd = endOfMonth(monthDate);

      const { data: monthSales } = await supabase
        .from('sales')
        .select('total_profit, status')
        .neq('status', 'cancelado')
        .gte('created_at', monthStart.toISOString())
        .lte('created_at', monthEnd.toISOString());

      const total = (monthSales || []).reduce((sum, s) => sum + s.total_profit, 0);

      monthlyData.push({
        month: format(monthDate, 'MMM', { locale: ptBR }),
        lucro: total,
      });
    }
    setChartData(monthlyData);
  };

  const loadExpensesReport = async (start: Date, end: Date) => {
    const { data: expenses } = await supabase
      .from('expenses')
      .select('*')
      .gte('date', start.toISOString().split('T')[0])
      .lte('date', end.toISOString().split('T')[0])
      .order('date', { ascending: false });

    const report = (expenses || []).map((e: Expense) => ({
      'Data': formatDate(e.date),
      'Categoria': expenseCategoryLabels[e.category],
      'Descricao': e.description || '-',
      'Valor': e.amount,
    }));

    setReportData(report);

    // Category breakdown
    const categoryTotals = (expenses || []).reduce((acc, e) => {
      const label = expenseCategoryLabels[e.category];
      acc[label] = (acc[label] || 0) + e.amount;
      return acc;
    }, {} as Record<string, number>);

    setChartData(Object.entries(categoryTotals).map(([name, value]) => ({ name, value })));
  };

  const loadProductsReport = async (start: Date, end: Date) => {
    const { data: items } = await supabase
      .from('sale_items')
      .select('product_name, quantity, revenue, profit')
      .gte('created_at', start.toISOString())
      .lte('created_at', end.toISOString());

    const productTotals = (items || []).reduce((acc, item) => {
      if (!acc[item.product_name]) {
        acc[item.product_name] = { quantidade: 0, receita: 0, lucro: 0 };
      }
      acc[item.product_name].quantidade += item.quantity;
      acc[item.product_name].receita += item.revenue;
      acc[item.product_name].lucro += item.profit;
      return acc;
    }, {} as Record<string, { quantidade: number; receita: number; lucro: number }>);

    const report = Object.entries(productTotals)
      .map(([name, data]) => ({
        'Produto': name,
        'Quantidade Vendida': data.quantidade,
        'Receita': data.receita,
        'Lucro': data.lucro,
      }))
      .sort((a, b) => b['Quantidade Vendida'] - a['Quantidade Vendida']);

    setReportData(report);
    setChartData(report.slice(0, 10));
  };

  const loadPlatformsReport = async (start: Date, end: Date) => {
    const { data: sales } = await supabase
      .from('sales')
      .select('platform, total_revenue, total_profit')
      .gte('created_at', start.toISOString())
      .lte('created_at', end.toISOString())
      .neq('status', 'cancelado');

    const platformTotals = (sales || []).reduce((acc, s) => {
      const label = platformLabels[s.platform];
      if (!acc[label]) {
        acc[label] = { vendas: 0, receita: 0, lucro: 0 };
      }
      acc[label].vendas += 1;
      acc[label].receita += s.total_revenue;
      acc[label].lucro += s.total_profit;
      return acc;
    }, {} as Record<string, { vendas: number; receita: number; lucro: number }>);

    const report = Object.entries(platformTotals).map(([platform, data]) => ({
      'Plataforma': platform,
      'Vendas': data.vendas,
      'Receita': data.receita,
      'Lucro': data.lucro,
    }));

    setReportData(report);
    setChartData(report);
  };

  const handleExport = () => {
    if (reportData.length === 0) return;

    const filename = `relatorio_${reportType}_${format(new Date(), 'dd-MM-yyyy')}`;
    exportToCSV(reportData as Record<string, unknown>[], filename);
  };

  const COLORS = ['#f59e0b', '#3b82f6', '#10b981', '#8b5cf6', '#ef4444', '#06b6d4', '#f97316'];

  const reportTitles: Record<ReportType, string> = {
    sales: 'Vendas por Periodo',
    revenue: 'Faturamento por Periodo',
    profit: 'Lucro por Periodo',
    expenses: 'Despesas por Categoria',
    products: 'Produtos Mais Vendidos',
    platforms: 'Vendas por Plataforma',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Relatorios</h1>
          <p className="text-gray-500 text-sm mt-1">Analise detalhada do seu negocio</p>
        </div>
        <button onClick={handleExport} disabled={reportData.length === 0} className="btn btn-gold">
          <Download className="w-4 h-4" />
          Exportar CSV
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="label">Tipo de Relatorio</label>
            <select value={reportType} onChange={(e) => setReportType(e.target.value as ReportType)} className="select">
              <option value="sales">Vendas por Periodo</option>
              <option value="revenue">Faturamento por Periodo</option>
              <option value="profit">Lucro por Periodo</option>
              <option value="expenses">Despesas por Categoria</option>
              <option value="products">Produtos Mais Vendidos</option>
              <option value="platforms">Vendas por Plataforma</option>
            </select>
          </div>
          <div className="flex-1 min-w-[150px]">
            <label className="label">Periodo</label>
            <select value={period} onChange={(e) => setPeriod(e.target.value)} className="select">
              <option value="today">Hoje</option>
              <option value="week">Esta semana</option>
              <option value="month">Este mes</option>
              <option value="year">Este ano</option>
            </select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black" />
        </div>
      ) : (
        <>
          {/* Chart */}
          {chartData.length > 0 && (
            <div className="card">
              <h3 className="font-semibold text-gray-900 mb-4">{reportTitles[reportType]}</h3>
              <div className="h-72">
                {reportType === 'expenses' || reportType === 'platforms' ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData as { name: string; value: number }[]}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {(chartData as { name: string; value: number }[]).map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => formatCurrency(value as number)} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData as Record<string, unknown>[]}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey={Object.keys((chartData as Record<string, unknown>[])[0] || {})[0]} tick={{ fontSize: 12 }} stroke="#6b7280" />
                      <YAxis tick={{ fontSize: 12 }} stroke="#6b7280" />
                      <Tooltip formatter={(value) => reportType === 'sales' ? value as number : formatCurrency(value as number)} />
                      <Bar dataKey={Object.keys((chartData as Record<string, unknown>[])[0] || {})[1]} fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          )}

          {/* Table */}
          <div className="card p-0 overflow-hidden">
            {reportData.length === 0 ? (
              <div className="p-8 text-center">
                <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">Nenhum dado encontrado para o periodo</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      {Object.keys(reportData[0] || {}).map((key) => (
                        <th key={key} className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">
                          {key}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {reportData.map((row, index) => (
                      <tr key={index} className="hover:bg-gray-50">
                        {Object.values(row as Record<string, unknown>).map((value, i) => {
                          const key = Object.keys(reportData[0] || {})[i]?.toLowerCase() || '';
                          const isCurrency = typeof value === 'number' && (
                            key.includes('receita') || key.includes('custo') || key.includes('lucro') || key.includes('valor')
                          );
                          return (
                            <td key={i} className="px-4 py-3 text-sm text-gray-900">
                              {isCurrency ? formatCurrency(value as number) : String(value ?? '')}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
