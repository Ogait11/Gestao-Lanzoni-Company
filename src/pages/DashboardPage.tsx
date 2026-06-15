import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { formatCurrency, formatDate, getDateRange } from '../lib/utils';
import type { DashboardStats, Sale, Expense } from '../types';
import {
  DollarSign,
  TrendingUp,
  ShoppingBag,
  Receipt,
  Package,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import { format, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentSales, setRecentSales] = useState<Sale[]>([]);
  const [recentExpenses, setRecentExpenses] = useState<Expense[]>([]);
  const [revenueChartData, setRevenueChartData] = useState<{ month: string; revenue: number; profit: number }[]>([]);
  const [expenseByCategory, setExpenseByCategory] = useState<{ name: string; value: number }[]>([]);
  const [salesEvolution, setSalesEvolution] = useState<{ month: string; count: number }[]>([]);
  const [period, setPeriod] = useState('month');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, [period]);

  const loadDashboard = async () => {
    setIsLoading(true);
    try {
      const { start, end } = getDateRange(period);

      // Parallel queries for performance
      const [
        salesResult,
        expensesResult,
        productsResult,
        recentSalesResult,
        recentExpensesResult,
        monthlyData,
        expenseCategories,
      ] = await Promise.all([
        // Sales stats
        supabase
          .from('sales')
          .select('total_revenue, total_cost, total_profit, status')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString()),
        // Expenses stats
        supabase
          .from('expenses')
          .select('amount')
          .gte('date', start.toISOString().split('T')[0])
          .lte('date', end.toISOString().split('T')[0]),
        // Products stats
        supabase.from('products').select('quantity, min_quantity, cost_price'),
        // Recent sales
        supabase
          .from('sales')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(5),
        // Recent expenses
        supabase
          .from('expenses')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(5),
        // Monthly revenue/profit (last 6 months)
        loadMonthlyData(),
        // Expenses by category
        loadExpenseByCategory(),
      ]);

      // Calculate stats
      const totalRevenue = salesResult.data?.reduce((sum, s) => sum + (s.status === 'cancelado' ? 0 : s.total_revenue), 0) || 0;
      const totalProfit = salesResult.data?.reduce((sum, s) => sum + (s.status === 'cancelado' ? 0 : s.total_profit), 0) || 0;
      const totalSales = salesResult.data?.filter(s => s.status !== 'cancelado').length || 0;
      const totalExpenses = expensesResult.data?.reduce((sum, e) => sum + e.amount, 0) || 0;
      const productsInStock = productsResult.data?.filter(p => p.quantity > 0).length || 0;
      const lowStockProducts = productsResult.data?.filter(p => p.quantity <= p.min_quantity).length || 0;

      setStats({
        totalRevenue,
        totalProfit,
        netProfit: totalProfit - totalExpenses,
        totalSales,
        totalExpenses,
        productsInStock,
        lowStockProducts,
      });

      setRecentSales(recentSalesResult.data || []);
      setRecentExpenses(recentExpensesResult.data || []);
      setRevenueChartData(monthlyData);
      setExpenseByCategory(expenseCategories);

      // Sales evolution
      const salesEvolutionData = await loadSalesEvolution();
      setSalesEvolution(salesEvolutionData);

    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadMonthlyData = async () => {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const date = subMonths(new Date(), i);
      const start = startOfMonth(date);
      const end = endOfMonth(date);

      const { data: sales } = await supabase
        .from('sales')
        .select('total_revenue, total_profit, status')
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString());

      const revenue = sales?.reduce((sum, s) => sum + (s.status === 'cancelado' ? 0 : s.total_revenue), 0) || 0;
      const profit = sales?.reduce((sum, s) => sum + (s.status === 'cancelado' ? 0 : s.total_profit), 0) || 0;

      months.push({
        month: format(date, 'MMM', { locale: ptBR }),
        revenue,
        profit,
      });
    }
    return months;
  };

  const loadExpenseByCategory = async () => {
    const { start, end } = getDateRange('year');
    const { data } = await supabase
      .from('expenses')
      .select('category, amount')
      .gte('date', start.toISOString().split('T')[0])
      .lte('date', end.toISOString().split('T')[0]);

    const categoryMap = new Map<string, number>();
    data?.forEach(e => {
      categoryMap.set(e.category, (categoryMap.get(e.category) || 0) + e.amount);
    });

    return Array.from(categoryMap.entries()).map(([name, value]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1).replace('_', ' '),
      value,
    }));
  };

  const loadSalesEvolution = async () => {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const date = subMonths(new Date(), i);
      const start = startOfMonth(date);
      const end = endOfMonth(date);

      const { count } = await supabase
        .from('sales')
        .select('*', { count: 'exact', head: true })
        .neq('status', 'cancelado')
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString());

      months.push({
        month: format(date, 'MMM', { locale: ptBR }),
        count: count || 0,
      });
    }
    return months;
  };

  const COLORS = ['#f59e0b', '#3b82f6', '#10b981', '#8b5cf6', '#ef4444', '#06b6d4', '#f97316', '#6366f1'];

  if (isLoading || !stats) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black" />
      </div>
    );
  }

  const StatCard = ({ title, value, icon: Icon, trend, trendValue, color = 'gold' }: {
    title: string;
    value: string;
    icon: React.ElementType;
    trend?: 'up' | 'down';
    trendValue?: string;
    color?: 'gold' | 'green' | 'red' | 'blue';
  }) => (
    <div className="stat-card">
      <div className="flex items-start justify-between">
        <div className={`p-2 rounded-lg ${color === 'gold' ? 'bg-gold-100' : color === 'green' ? 'bg-green-100' : color === 'red' ? 'bg-red-100' : 'bg-blue-100'}`}>
          <Icon className={`w-5 h-5 ${color === 'gold' ? 'text-gold-600' : color === 'green' ? 'text-green-600' : color === 'red' ? 'text-red-600' : 'text-blue-600'}`} />
        </div>
        {trend && (
          <div className={`flex items-center gap-1 text-xs ${trend === 'up' ? 'text-green-600' : 'text-red-600'}`}>
            {trend === 'up' ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
            {trendValue}
          </div>
        )}
      </div>
      <div className="mt-3">
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-sm text-gray-500 mt-1">{title}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 text-sm mt-1">Visão geral do seu negócio</p>
        </div>
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="select w-auto"
        >
          <option value="today">Hoje</option>
          <option value="week">Esta semana</option>
          <option value="month">Este mês</option>
          <option value="year">Este ano</option>
        </select>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Faturamento Total"
          value={formatCurrency(stats.totalRevenue)}
          icon={DollarSign}
          color="gold"
        />
        <StatCard
          title="Lucro Total"
          value={formatCurrency(stats.totalProfit)}
          icon={TrendingUp}
          color="green"
        />
        <StatCard
          title="Lucro Líquido"
          value={formatCurrency(stats.netProfit)}
          icon={Activity}
          color="blue"
        />
        <StatCard
          title="Total de Vendas"
          value={stats.totalSales.toString()}
          icon={ShoppingBag}
          color="gold"
        />
        <StatCard
          title="Despesas Totais"
          value={formatCurrency(stats.totalExpenses)}
          icon={Receipt}
          color="red"
        />
        <StatCard
          title="Produtos em Estoque"
          value={stats.productsInStock.toString()}
          icon={Package}
          color="blue"
        />
        <StatCard
          title="Estoque Baixo"
          value={stats.lowStockProducts.toString()}
          icon={AlertTriangle}
          color="red"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue & Profit Chart */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Faturamento e Lucro Mensal</h3>
          {revenueChartData.length > 0 && (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueChartData}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#6b7280" />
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
                    name="Faturamento"
                  />
                  <Area
                    type="monotone"
                    dataKey="profit"
                    stroke="#10b981"
                    fill="url(#colorProfit)"
                    strokeWidth={2}
                    name="Lucro"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Expenses by Category */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Despesas por Categoria</h3>
          {expenseByCategory.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={expenseByCategory}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {expenseByCategory.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => formatCurrency(value as number)}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb' }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap gap-3 justify-center mt-2">
                {expenseByCategory.map((item, index) => (
                  <div key={item.name} className="flex items-center gap-1.5 text-xs">
                    <div
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    />
                    <span className="text-gray-600">{item.name}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-500">
              Nenhuma despesa registrada
            </div>
          )}
        </div>
      </div>

      {/* Sales Evolution */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Evolução das Vendas</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={salesEvolution}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#6b7280" />
              <YAxis tick={{ fontSize: 12 }} stroke="#6b7280" />
              <Tooltip
                contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb' }}
              />
              <Bar dataKey="count" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Vendas" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Sales */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Últimas Vendas</h3>
          {recentSales.length > 0 ? (
            <div className="space-y-3">
              {recentSales.map((sale) => (
                <div
                  key={sale.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
                >
                  <div>
                    <p className="font-medium text-gray-900">{sale.customer_name || 'Cliente não informado'}</p>
                    <p className="text-sm text-gray-500">{formatDate(sale.created_at)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-900">{formatCurrency(sale.total_revenue)}</p>
                    <p className={`text-xs px-2 py-0.5 rounded-full inline-block ${
                      sale.status === 'pago' ? 'bg-green-100 text-green-700' :
                      sale.status === 'pendente' ? 'bg-yellow-100 text-yellow-700' :
                      'bg-red-100 text-red-700'
                    }`}>
                      {sale.status === 'pago' ? 'Pago' : sale.status === 'pendente' ? 'Pendente' : 'Cancelado'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">Nenhuma venda registrada</p>
          )}
        </div>

        {/* Recent Expenses */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Últimas Despesas</h3>
          {recentExpenses.length > 0 ? (
            <div className="space-y-3">
              {recentExpenses.map((expense) => (
                <div
                  key={expense.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
                >
                  <div>
                    <p className="font-medium text-gray-900">{expense.description || expense.category}</p>
                    <p className="text-sm text-gray-500">{formatDate(expense.date)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-red-600">-{formatCurrency(expense.amount)}</p>
                    <p className="text-xs text-gray-500 capitalize">{expense.category.replace('_', ' ')}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">Nenhuma despesa registrada</p>
          )}
        </div>
      </div>
    </div>
  );
}
