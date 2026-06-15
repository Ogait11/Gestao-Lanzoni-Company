import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { logAudit } from '../lib/audit';
import {
  formatCurrency,
  formatDate,
  platformLabels,
  statusLabels,
  generateSaleNumber,
} from '../lib/utils';
import type { Sale } from '../types';
import { useAuth } from '../contexts/AuthContext';
import {
  Plus,
  Search,
  Filter,
  ShoppingCart,
  Trash2,
  Edit3,
  X,
  ChevronDown,
  Check,
  MoreVertical,
} from 'lucide-react';

interface SaleFormData {
  customer_name: string;
  platform: Sale['platform'];
  status: Sale['status'];
  notes: string;
  items: SaleItemFormData[];
}

interface SaleItemFormData {
  product_id: string | null;
  product_name: string;
  quantity: number;
  cost_price: number;
  sale_price: number;
}

export default function SalesPage() {
  const { user } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterPlatform, setFilterPlatform] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [showModal, setShowModal] = useState(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [formData, setFormData] = useState<SaleFormData>({
    customer_name: '',
    platform: 'instagram',
    status: 'pago',
    notes: '',
    items: [{ product_id: null, product_name: '', quantity: 1, cost_price: 0, sale_price: 0 }],
  });
  const [showFilters, setShowFilters] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    loadSales();
  }, []);

  useEffect(() => {
    const unsubscribe = setTimeout(() => {
      loadSales();
    }, 300);
    return () => clearTimeout(unsubscribe);
  }, [searchTerm, filterPlatform, filterStatus]);

  const loadSales = async () => {
    setIsLoading(true);
    try {
      let query = supabase
        .from('sales')
        .select('*')
        .order('created_at', { ascending: false });

      if (searchTerm) {
        query = query.or(`customer_name.ilike.%${searchTerm}%,sale_number.ilike.%${searchTerm}%`);
      }
      if (filterPlatform) {
        query = query.eq('platform', filterPlatform);
      }
      if (filterStatus) {
        query = query.eq('status', filterStatus);
      }

      const { data, error } = await query;
      if (error) throw error;
      setSales(data || []);
    } catch (error) {
      console.error('Error loading sales:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      customer_name: '',
      platform: 'instagram',
      status: 'pago',
      notes: '',
      items: [{ product_id: null, product_name: '', quantity: 1, cost_price: 0, sale_price: 0 }],
    });
    setEditingSale(null);
  };

  const openNewSaleModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditSaleModal = async (sale: Sale) => {
    const { data: items } = await supabase
      .from('sale_items')
      .select('*')
      .eq('sale_id', sale.id);

    setEditingSale(sale);
    setFormData({
      customer_name: sale.customer_name || '',
      platform: sale.platform,
      status: sale.status,
      notes: sale.notes || '',
      items: items?.map(item => ({
        product_id: item.product_id,
        product_name: item.product_name,
        quantity: item.quantity,
        cost_price: item.cost_price,
        sale_price: item.sale_price,
      })) || [],
    });
    setShowModal(true);
    setOpenMenuId(null);
  };

  const addItem = () => {
    setFormData(prev => ({
      ...prev,
      items: [...prev.items, { product_id: null, product_name: '', quantity: 1, cost_price: 0, sale_price: 0 }],
    }));
  };

  const removeItem = (index: number) => {
    if (formData.items.length === 1) return;
    setFormData(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  const updateItem = (index: number, field: keyof SaleItemFormData, value: string | number | null) => {
    setFormData(prev => {
      const items = [...prev.items];
      items[index] = { ...items[index], [field]: value };
      return { ...prev, items };
    });
  };

  const calculateTotals = useCallback(() => {
    let totalRevenue = 0;
    let totalCost = 0;

    formData.items.forEach(item => {
      totalRevenue += item.sale_price * item.quantity;
      totalCost += item.cost_price * item.quantity;
    });

    const totalProfit = totalRevenue - totalCost;
    const profitMargin = totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : 0;

    return { totalRevenue, totalCost, totalProfit, profitMargin };
  }, [formData.items]);

  const handleSave = async () => {
    if (formData.items.some(item => !item.product_name || item.quantity <= 0 || item.sale_price <= 0)) {
      alert('Preencha todos os campos dos itens corretamente');
      return;
    }

    const { totalRevenue, totalCost, totalProfit, profitMargin } = calculateTotals();

    try {
      if (editingSale) {
        const { error } = await supabase
          .from('sales')
          .update({
            customer_name: formData.customer_name || null,
            platform: formData.platform,
            status: formData.status,
            notes: formData.notes || null,
            total_revenue: totalRevenue,
            total_cost: totalCost,
            total_profit: totalProfit,
            profit_margin: profitMargin,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingSale.id);

        if (error) throw error;

        // Delete old items and insert new ones
        const { error: delError } = await supabase.from('sale_items').delete().eq('sale_id', editingSale.id);
        if (delError) throw delError;

        const saleItems = formData.items.map(item => ({
          sale_id: editingSale.id,
          product_id: item.product_id,
          product_name: item.product_name,
          quantity: item.quantity,
          cost_price: item.cost_price,
          sale_price: item.sale_price,
          revenue: item.sale_price * item.quantity,
          cost: item.cost_price * item.quantity,
          profit: (item.sale_price - item.cost_price) * item.quantity,
        }));

        const { error: itemsError } = await supabase.from('sale_items').insert(saleItems);
        if (itemsError) throw itemsError;

        await logAudit({
          userId: user?.id || null,
          userName: user?.full_name || null,
          module: 'sales',
          action: 'update',
          recordId: editingSale.id,
          description: `Venda ${editingSale.sale_number} atualizada`,
        });
      } else {
        const saleNumber = generateSaleNumber();

        const { data: sale, error } = await supabase
          .from('sales')
          .insert({
            sale_number: saleNumber,
            customer_name: formData.customer_name || null,
            platform: formData.platform,
            status: formData.status,
            notes: formData.notes || null,
            total_revenue: totalRevenue,
            total_cost: totalCost,
            total_profit: totalProfit,
            profit_margin: profitMargin,
            created_by: user?.id,
          })
          .select()
          .single();

        if (error) throw error;

        const saleItems = formData.items.map(item => ({
          sale_id: sale.id,
          product_id: item.product_id,
          product_name: item.product_name,
          quantity: item.quantity,
          cost_price: item.cost_price,
          sale_price: item.sale_price,
          revenue: item.sale_price * item.quantity,
          cost: item.cost_price * item.quantity,
          profit: (item.sale_price - item.cost_price) * item.quantity,
        }));

        const { error: itemsError } = await supabase.from('sale_items').insert(saleItems);
        if (itemsError) throw itemsError;

        await logAudit({
          userId: user?.id || null,
          userName: user?.full_name || null,
          module: 'sales',
          action: 'create',
          recordId: sale.id,
          description: `Venda ${saleNumber} criada`,
        });
      }

      setShowModal(false);
      resetForm();
      loadSales();
    } catch (error) {
      console.error('Error saving sale:', error);
      alert('Erro ao salvar venda');
    }
  };

  const handleDelete = async (sale: Sale) => {
    if (!confirm(`Deseja excluir a venda ${sale.sale_number}?`)) return;

    try {
      const { error: delItemsError } = await supabase.from('sale_items').delete().eq('sale_id', sale.id);
      if (delItemsError) throw delItemsError;

      const { error: delSaleError } = await supabase.from('sales').delete().eq('id', sale.id);
      if (delSaleError) throw delSaleError;

      await logAudit({
        userId: user?.id || null,
        userName: user?.full_name || null,
        module: 'sales',
        action: 'delete',
        recordId: sale.id,
        description: `Venda ${sale.sale_number} excluída`,
      });

      loadSales();
    } catch (error) {
      console.error('Error deleting sale:', error);
      alert('Erro ao excluir venda');
    }
    setOpenMenuId(null);
  };

  const handleCancel = async (sale: Sale) => {
    if (!confirm(`Deseja cancelar a venda ${sale.sale_number}?`)) return;

    try {
      await supabase
        .from('sales')
        .update({ status: 'cancelado', updated_at: new Date().toISOString() })
        .eq('id', sale.id);

      await logAudit({
        userId: user?.id || null,
        userName: user?.full_name || null,
        module: 'sales',
        action: 'cancel',
        recordId: sale.id,
        description: `Venda ${sale.sale_number} cancelada`,
      });

      loadSales();
    } catch (error) {
      console.error('Error canceling sale:', error);
    }
    setOpenMenuId(null);
  };

  const totals = calculateTotals();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Vendas</h1>
          <p className="text-gray-500 text-sm mt-1">Gerencie suas vendas</p>
        </div>
        <button onClick={openNewSaleModal} className="btn btn-gold">
          <Plus className="w-4 h-4" />
          Nova Venda
        </button>
      </div>

      {/* Search and Filters */}
      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por cliente ou número da venda..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-9"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="btn btn-secondary"
          >
            <Filter className="w-4 h-4" />
            Filtros
            <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {showFilters && (
          <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t border-gray-200">
            <div className="flex-1 min-w-[150px]">
              <label className="label">Plataforma</label>
              <select
                value={filterPlatform}
                onChange={(e) => setFilterPlatform(e.target.value)}
                className="select"
              >
                <option value="">Todas</option>
                {Object.entries(platformLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[150px]">
              <label className="label">Status</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="select"
              >
                <option value="">Todos</option>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Sales List */}
      <div className="card p-0 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black mx-auto" />
          </div>
        ) : sales.length === 0 ? (
          <div className="p-8 text-center">
            <ShoppingCart className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">Nenhuma venda encontrada</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Venda</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Cliente</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">Data</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider hidden sm:table-cell">Plataforma</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">Lucro</th>
                  <th className="text-center px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {sales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">{sale.sale_number}</p>
                      <p className="text-xs text-gray-500 md:hidden">{formatDate(sale.created_at)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-gray-900">{sale.customer_name || '-'}</p>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <p className="text-gray-600">{formatDate(sale.created_at)}</p>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <span className="text-gray-600">{platformLabels[sale.platform]}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <p className="font-medium text-gray-900">{formatCurrency(sale.total_revenue)}</p>
                    </td>
                    <td className="px-4 py-3 text-right hidden lg:table-cell">
                      <p className="font-medium text-green-600">{formatCurrency(sale.total_profit)}</p>
                      <p className="text-xs text-gray-500">{sale.profit_margin}%</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                        sale.status === 'pago' ? 'bg-green-100 text-green-700' :
                        sale.status === 'pendente' ? 'bg-yellow-100 text-yellow-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {statusLabels[sale.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="relative">
                        <button
                          onClick={() => setOpenMenuId(openMenuId === sale.id ? null : sale.id)}
                          className="p-1 rounded hover:bg-gray-200"
                        >
                          <MoreVertical className="w-4 h-4 text-gray-400" />
                        </button>
                        {openMenuId === sale.id && (
                          <div className="absolute right-0 top-full mt-1 w-40 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-10">
                            <button
                              onClick={() => openEditSaleModal(sale)}
                              className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                            >
                              <Edit3 className="w-4 h-4" /> Editar
                            </button>
                            {sale.status !== 'cancelado' && (
                              <button
                                onClick={() => handleCancel(sale)}
                                className="w-full text-left px-4 py-2 text-sm text-orange-600 hover:bg-orange-50 flex items-center gap-2"
                              >
                                <X className="w-4 h-4" /> Cancelar
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(sale)}
                              className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                            >
                              <Trash2 className="w-4 h-4" /> Excluir
                            </button>
                          </div>
                        )}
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
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">
                {editingSale ? 'Editar Venda' : 'Nova Venda'}
              </h2>
              <button
                onClick={() => { setShowModal(false); resetForm(); }}
                className="p-2 rounded-lg hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Sale Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Nome do Cliente</label>
                  <input
                    type="text"
                    value={formData.customer_name}
                    onChange={(e) => setFormData(prev => ({ ...prev, customer_name: e.target.value }))}
                    className="input"
                    placeholder="Nome do cliente (opcional)"
                  />
                </div>
                <div>
                  <label className="label">Plataforma</label>
                  <select
                    value={formData.platform}
                    onChange={(e) => setFormData(prev => ({ ...prev, platform: e.target.value as Sale['platform'] }))}
                    className="select"
                  >
                    {Object.entries(platformLabels).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as Sale['status'] }))}
                    className="select"
                  >
                    {Object.entries(statusLabels).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="label">Observações</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                  className="input min-h-[80px] resize-none"
                  placeholder="Observações sobre a venda..."
                />
              </div>

              {/* Items */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="label mb-0">Itens da Venda</label>
                  <button
                    type="button"
                    onClick={addItem}
                    className="text-sm text-gold-600 hover:text-gold-700 flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    Adicionar Item
                  </button>
                </div>

                <div className="space-y-3">
                  {formData.items.map((item, index) => (
                    <div key={index} className="p-4 rounded-lg border border-gray-200 bg-gray-50">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                        <div className="sm:col-span-4">
                          <label className="text-xs text-gray-500 mb-1 block">Produto</label>
                          <input
                            type="text"
                            value={item.product_name}
                            onChange={(e) => updateItem(index, 'product_name', e.target.value)}
                            className="input"
                            placeholder="Nome do produto"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-xs text-gray-500 mb-1 block">Quantidade</label>
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateItem(index, 'quantity', parseInt(e.target.value) || 1)}
                            className="input"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="text-xs text-gray-500 mb-1 block">Preço de Custo</label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">R$</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.cost_price}
                              onChange={(e) => updateItem(index, 'cost_price', parseFloat(e.target.value) || 0)}
                              className="input pl-9"
                            />
                          </div>
                        </div>
                        <div className="sm:col-span-3">
                          <label className="text-xs text-gray-500 mb-1 block">Preço de Venda</label>
                          <div className="flex gap-2">
                            <div className="flex-1 relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">R$</span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.sale_price}
                                onChange={(e) => updateItem(index, 'sale_price', parseFloat(e.target.value) || 0)}
                                className="input pl-9"
                              />
                            </div>
                            {formData.items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeItem(index)}
                                className="p-2 text-red-500 hover:bg-red-50 rounded-lg flex-shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                        <span>Custo total: {formatCurrency(item.cost_price * item.quantity)}</span>
                        <span>Lucro: <span className={`font-medium ${(item.sale_price - item.cost_price) * item.quantity >= 0 ? 'text-green-600' : 'text-red-600'}`}>{formatCurrency((item.sale_price - item.cost_price) * item.quantity)}</span></span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totals */}
              <div className="p-4 rounded-lg bg-black text-white">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <p className="text-xs text-gray-400">Receita Total</p>
                    <p className="text-lg font-bold">{formatCurrency(totals.totalRevenue)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Custo Total</p>
                    <p className="text-lg font-bold">{formatCurrency(totals.totalCost)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Lucro Total</p>
                    <p className="text-lg font-bold text-gold-400">{formatCurrency(totals.totalProfit)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Margem</p>
                    <p className="text-lg font-bold">{totals.profitMargin}%</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => { setShowModal(false); resetForm(); }}
                className="btn btn-secondary"
              >
                Cancelar
              </button>
              <button onClick={handleSave} className="btn btn-gold">
                <Check className="w-4 h-4" />
                {editingSale ? 'Salvar' : 'Criar Venda'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
