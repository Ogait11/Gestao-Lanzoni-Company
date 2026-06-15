import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { logAudit } from '../lib/audit';
import { formatCurrency, formatDate, expenseCategoryLabels } from '../lib/utils';
import type { Expense } from '../types';
import { useAuth } from '../contexts/AuthContext';
import {
  Plus,
  Search,
  Receipt,
  Edit3,
  Trash2,
  X,
  Filter,
  ChevronDown,
  DollarSign,
  TrendingDown,
} from 'lucide-react';
import { format, startOfDay, startOfMonth } from 'date-fns';

interface ExpenseFormData {
  date: string;
  category: Expense['category'];
  description: string;
  amount: number;
}

export default function ExpensesPage() {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterPeriod, setFilterPeriod] = useState('month');
  const [showModal, setShowModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [formData, setFormData] = useState<ExpenseFormData>({
    date: format(new Date(), 'yyyy-MM-dd'),
    category: 'outros',
    description: '',
    amount: 0,
  });

  useEffect(() => {
    loadExpenses();
  }, [filterCategory, filterPeriod]);

  useEffect(() => {
    const timeout = setTimeout(loadExpenses, 300);
    return () => clearTimeout(timeout);
  }, [searchTerm]);

  const loadExpenses = async () => {
    setIsLoading(true);
    try {
      let query = supabase.from('expenses').select('*').order('date', { ascending: false });

      if (searchTerm) {
        query = query.ilike('description', `%${searchTerm}%`);
      }
      if (filterCategory) {
        query = query.eq('category', filterCategory);
      }

      // Apply date filter
      const now = new Date();
      if (filterPeriod === 'today') {
        query = query.gte('date', format(startOfDay(now), 'yyyy-MM-dd'));
      } else if (filterPeriod === 'week') {
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - now.getDay());
        query = query.gte('date', format(weekStart, 'yyyy-MM-dd'));
      } else if (filterPeriod === 'month') {
        query = query.gte('date', format(startOfMonth(now), 'yyyy-MM-dd'));
      } else if (filterPeriod === 'year') {
        const yearStart = new Date(now.getFullYear(), 0, 1);
        query = query.gte('date', format(yearStart, 'yyyy-MM-dd'));
      }

      const { data, error } = await query;
      if (error) throw error;
      setExpenses(data || []);
    } catch (error) {
      console.error('Error loading expenses:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      date: format(new Date(), 'yyyy-MM-dd'),
      category: 'outros',
      description: '',
      amount: 0,
    });
    setEditingExpense(null);
  };

  const openNewModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (expense: Expense) => {
    setEditingExpense(expense);
    setFormData({
      date: expense.date,
      category: expense.category,
      description: expense.description || '',
      amount: expense.amount,
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (formData.amount <= 0) {
      alert('Valor deve ser maior que zero');
      return;
    }

    try {
      if (editingExpense) {
        const { error } = await supabase
          .from('expenses')
          .update({
            date: formData.date,
            category: formData.category,
            description: formData.description || null,
            amount: formData.amount,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingExpense.id);

        if (error) throw error;

        await logAudit({
          userId: user?.id || null,
          userName: user?.full_name || null,
          module: 'expenses',
          action: 'update',
          recordId: editingExpense.id,
          description: `Despesa atualizada: ${expenseCategoryLabels[formData.category]} - ${formatCurrency(formData.amount)}`,
        });
      } else {
        const { error } = await supabase.from('expenses').insert({
          date: formData.date,
          category: formData.category,
          description: formData.description || null,
          amount: formData.amount,
          created_by: user?.id,
        });

        if (error) throw error;

        await logAudit({
          userId: user?.id || null,
          userName: user?.full_name || null,
          module: 'expenses',
          action: 'create',
          description: `Nova despesa: ${expenseCategoryLabels[formData.category]} - ${formatCurrency(formData.amount)}`,
        });
      }

      setShowModal(false);
      resetForm();
      loadExpenses();
    } catch (error) {
      console.error('Error saving expense:', error);
      alert('Erro ao salvar despesa');
    }
  };

  const handleDelete = async (expense: Expense) => {
    if (!confirm('Deseja excluir esta despesa?')) return;

    try {
      await supabase.from('expenses').delete().eq('id', expense.id);

      await logAudit({
        userId: user?.id || null,
        userName: user?.full_name || null,
        module: 'expenses',
        action: 'delete',
        recordId: expense.id,
        description: `Despesa excluída: ${expenseCategoryLabels[expense.category]} - ${formatCurrency(expense.amount)}`,
      });

      loadExpenses();
    } catch (error) {
      console.error('Error deleting expense:', error);
      alert('Erro ao excluir despesa');
    }
  };

  const totalAmount = expenses.reduce((sum, e) => sum + e.amount, 0);

  const categoryTotals = expenses.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Despesas</h1>
          <p className="text-gray-500 text-sm mt-1">Controle de despesas</p>
        </div>
        <button onClick={openNewModal} className="btn btn-gold">
          <Plus className="w-4 h-4" />
          Nova Despesa
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-red-100">
              <TrendingDown className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalAmount)}</p>
              <p className="text-xs text-gray-500">Total no período</p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100">
              <Receipt className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{expenses.length}</p>
              <p className="text-xs text-gray-500">Despesas registradas</p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-100">
              <DollarSign className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {expenses.length > 0 ? formatCurrency(totalAmount / expenses.length) : formatCurrency(0)}
              </p>
              <p className="text-xs text-gray-500">Média por despesa</p>
            </div>
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="card">
        <h3 className="font-semibold text-gray-900 mb-4">Despesas por Categoria</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Object.entries(categoryTotals).map(([category, total]) => (
            <div key={category} className="p-3 rounded-lg bg-gray-50">
              <p className="text-xs text-gray-500 capitalize">{category.replace('_', ' ')}</p>
              <p className="font-semibold text-gray-900">{formatCurrency(total)}</p>
            </div>
          ))}
          {Object.keys(categoryTotals).length === 0 && (
            <p className="col-span-full text-gray-500 text-sm">Nenhuma despesa no período</p>
          )}
        </div>
      </div>

      {/* Search and Filters */}
      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar despesas..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-9"
            />
          </div>
          <button onClick={() => setShowFilters(!showFilters)} className="btn btn-secondary">
            <Filter className="w-4 h-4" />
            Filtros
            <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {showFilters && (
          <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t border-gray-200">
            <div className="flex-1 min-w-[150px]">
              <label className="label">Categoria</label>
              <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="select">
                <option value="">Todas</option>
                {Object.entries(expenseCategoryLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[150px]">
              <label className="label">Período</label>
              <select value={filterPeriod} onChange={(e) => setFilterPeriod(e.target.value)} className="select">
                <option value="today">Hoje</option>
                <option value="week">Esta semana</option>
                <option value="month">Este mês</option>
                <option value="year">Este ano</option>
                <option value="all">Todo período</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Expenses List */}
      <div className="card p-0 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black mx-auto" />
          </div>
        ) : expenses.length === 0 ? (
          <div className="p-8 text-center">
            <Receipt className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">Nenhuma despesa encontrada</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Data</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Categoria</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Descrição</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Valor</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {expenses.map((expense) => (
                  <tr key={expense.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="text-gray-900">{formatDate(expense.date)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-700 capitalize">
                        {expenseCategoryLabels[expense.category]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-gray-900">{expense.description || '-'}</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <p className="font-semibold text-red-600">-{formatCurrency(expense.amount)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEditModal(expense)}
                          className="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(expense)}
                          className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">
                {editingExpense ? 'Editar Despesa' : 'Nova Despesa'}
              </h2>
              <button onClick={() => { setShowModal(false); resetForm(); }} className="p-2 rounded-lg hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="label">Data</label>
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                  className="input"
                />
              </div>
              <div>
                <label className="label">Categoria</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value as Expense['category'] }))}
                  className="select"
                >
                  {Object.entries(expenseCategoryLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Descrição</label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  className="input"
                  placeholder="Descrição da despesa"
                />
              </div>
              <div>
                <label className="label">Valor</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">R$</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.amount}
                    onChange={(e) => setFormData(prev => ({ ...prev, amount: parseFloat(e.target.value) || 0 }))}
                    className="input pl-9"
                  />
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button onClick={() => { setShowModal(false); resetForm(); }} className="btn btn-secondary">
                Cancelar
              </button>
              <button onClick={handleSave} className="btn btn-gold">
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
