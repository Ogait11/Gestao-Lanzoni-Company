import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { logAudit } from '../lib/audit';
import { formatCurrency, formatDate } from '../lib/utils';
import type { Product, InventoryMovement } from '../types';
import { useAuth } from '../contexts/AuthContext';
import {
  Plus,
  Search,
  Package,
  Edit3,
  X,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  History,
  DollarSign,
} from 'lucide-react';

interface ProductFormData {
  name: string;
  category: string;
  color: string;
  size: string;
  quantity: number;
  min_quantity: number;
  cost_price: number;
  notes: string;
}

interface MovementFormData {
  movement_type: 'entrada' | 'saida' | 'ajuste';
  quantity: number;
  notes: string;
}

export default function InventoryPage() {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStock, setFilterStock] = useState('');
  const [showProductModal, setShowProductModal] = useState(false);
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [movementProduct, setMovementProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState<ProductFormData>({
    name: '',
    category: '',
    color: '',
    size: '',
    quantity: 0,
    min_quantity: 0,
    cost_price: 0,
    notes: '',
  });
  const [movementForm, setMovementForm] = useState<MovementFormData>({
    movement_type: 'entrada',
    quantity: 1,
    notes: '',
  });

  const categories = ['Acessórios', 'Roupas', 'Sapatos', 'Bolsas', 'Bijuterias', 'Outros'];
  const stockFilters = [
    { value: '', label: 'Todos' },
    { value: 'low', label: 'Estoque Baixo' },
    { value: 'empty', label: 'Sem Estoque' },
    { value: 'available', label: 'Disponível' },
  ];

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    const timeout = setTimeout(loadProducts, 300);
    return () => clearTimeout(timeout);
  }, [searchTerm, filterCategory, filterStock]);

  const loadProducts = async () => {
    setIsLoading(true);
    try {
      let query = supabase.from('products').select('*').order('name');

      if (searchTerm) {
        query = query.or(`name.ilike.%${searchTerm}%,category.ilike.%${searchTerm}%`);
      }
      if (filterCategory) {
        query = query.eq('category', filterCategory);
      }

      const { data, error } = await query;
      if (error) throw error;

      let filtered = data || [];
      if (filterStock === 'low') {
        filtered = filtered.filter(p => p.quantity <= p.min_quantity && p.quantity > 0);
      } else if (filterStock === 'empty') {
        filtered = filtered.filter(p => p.quantity === 0);
      } else if (filterStock === 'available') {
        filtered = filtered.filter(p => p.quantity > p.min_quantity);
      }

      setProducts(filtered);
    } catch (error) {
      console.error('Error loading products:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadMovements = async (productId: string) => {
    const { data } = await supabase
      .from('inventory_movements')
      .select('*')
      .eq('product_id', productId)
      .order('created_at', { ascending: false });
    setMovements(data || []);
  };

  const resetProductForm = () => {
    setProductForm({
      name: '',
      category: '',
      color: '',
      size: '',
      quantity: 0,
      min_quantity: 0,
      cost_price: 0,
      notes: '',
    });
    setEditingProduct(null);
  };

  const openNewProductModal = () => {
    resetProductForm();
    setShowProductModal(true);
  };

  const openEditProductModal = (product: Product) => {
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      category: product.category || '',
      color: product.color || '',
      size: product.size || '',
      quantity: product.quantity,
      min_quantity: product.min_quantity,
      cost_price: product.cost_price,
      notes: product.notes || '',
    });
    setShowProductModal(true);
  };

  const openMovementModal = (product: Product, type: 'entrada' | 'saida' | 'ajuste') => {
    setMovementProduct(product);
    setMovementForm({ movement_type: type, quantity: type === 'saida' ? Math.min(1, product.quantity) : 1, notes: '' });
    setShowMovementModal(true);
  };

  const openHistoryModal = async (product: Product) => {
    setMovementProduct(product);
    await loadMovements(product.id);
    setShowHistoryModal(true);
  };

  const handleSaveProduct = async () => {
    if (!productForm.name) {
      alert('Nome do produto é obrigatório');
      return;
    }

    try {
      if (editingProduct) {
        const { error } = await supabase
          .from('products')
          .update({
            name: productForm.name,
            category: productForm.category || null,
            color: productForm.color || null,
            size: productForm.size || null,
            quantity: productForm.quantity,
            min_quantity: productForm.min_quantity,
            cost_price: productForm.cost_price,
            notes: productForm.notes || null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingProduct.id);

        if (error) throw error;

        await logAudit({
          userId: user?.id || null,
          userName: user?.full_name || null,
          module: 'products',
          action: 'update',
          recordId: editingProduct.id,
          description: `Produto ${productForm.name} atualizado`,
        });
      } else {
        const { error } = await supabase.from('products').insert({
          name: productForm.name,
          category: productForm.category || null,
          color: productForm.color || null,
          size: productForm.size || null,
          quantity: productForm.quantity,
          min_quantity: productForm.min_quantity,
          cost_price: productForm.cost_price,
          notes: productForm.notes || null,
        });

        if (error) throw error;

        await logAudit({
          userId: user?.id || null,
          userName: user?.full_name || null,
          module: 'products',
          action: 'create',
          description: `Produto ${productForm.name} criado`,
        });
      }

      setShowProductModal(false);
      resetProductForm();
      loadProducts();
    } catch (error) {
      console.error('Error saving product:', error);
      alert('Erro ao salvar produto');
    }
  };

  const handleMovement = async () => {
    if (!movementProduct || movementForm.quantity <= 0) {
      alert('Quantidade inválida');
      return;
    }

    if (movementForm.movement_type === 'saida' && movementForm.quantity > movementProduct.quantity) {
      alert('Quantidade insuficiente em estoque');
      return;
    }

    try {
      const previousQuantity = movementProduct.quantity;
      let newQuantity = previousQuantity;

      if (movementForm.movement_type === 'entrada') {
        newQuantity = previousQuantity + movementForm.quantity;
      } else if (movementForm.movement_type === 'saida') {
        newQuantity = previousQuantity - movementForm.quantity;
      } else {
        newQuantity = movementForm.quantity;
      }

      const { error: updateError } = await supabase
        .from('products')
        .update({ quantity: newQuantity, updated_at: new Date().toISOString() })
        .eq('id', movementProduct.id);
      if (updateError) throw updateError;

      const { error: movError } = await supabase.from('inventory_movements').insert({
        product_id: movementProduct.id,
        movement_type: movementForm.movement_type,
        quantity: movementForm.quantity,
        previous_quantity: previousQuantity,
        new_quantity: newQuantity,
        notes: movementForm.notes || null,
        created_by: user?.id,
      });
      if (movError) throw movError;

      await logAudit({
        userId: user?.id || null,
        userName: user?.full_name || null,
        module: 'inventory',
        action: movementForm.movement_type,
        recordId: movementProduct.id,
        description: `${movementForm.movement_type === 'entrada' ? 'Entrada' : movementForm.movement_type === 'saida' ? 'Saída' : 'Ajuste'} de ${movementForm.quantity} unidades de ${movementProduct.name}`,
      });

      setShowMovementModal(false);
      setMovementProduct(null);
      loadProducts();
    } catch (error) {
      console.error('Error recording movement:', error);
      alert('Erro ao registrar movimentação');
    }
  };

  const totalValue = products.reduce((sum, p) => sum + (p.quantity * p.cost_price), 0);
  const lowStockCount = products.filter(p => p.quantity <= p.min_quantity && p.quantity > 0).length;
  const emptyStockCount = products.filter(p => p.quantity === 0).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Estoque</h1>
          <p className="text-gray-500 text-sm mt-1">Controle de produtos de pronta entrega</p>
        </div>
        <button onClick={openNewProductModal} className="btn btn-gold">
          <Plus className="w-4 h-4" />
          Novo Produto
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100">
              <Package className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{products.length}</p>
              <p className="text-xs text-gray-500">Produtos</p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-gold-100">
              <DollarSign className="w-5 h-5 text-gold-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalValue)}</p>
              <p className="text-xs text-gray-500">Valor Total</p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-orange-100">
              <AlertTriangle className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{lowStockCount}</p>
              <p className="text-xs text-gray-500">Estoque Baixo</p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-red-100">
              <Package className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{emptyStockCount}</p>
              <p className="text-xs text-gray-500">Sem Estoque</p>
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar produtos..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-9"
            />
          </div>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="select w-full sm:w-40"
          >
            <option value="">Todas categorias</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select
            value={filterStock}
            onChange={(e) => setFilterStock(e.target.value)}
            className="select w-full sm:w-40"
          >
            {stockFilters.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        </div>
      </div>

      {/* Products Grid */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black" />
        </div>
      ) : products.length === 0 ? (
        <div className="card p-12 text-center">
          <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">Nenhum produto encontrado</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((product) => {
            const isLow = product.quantity <= product.min_quantity && product.quantity > 0;
            const isEmpty = product.quantity === 0;

            return (
              <div key={product.id} className={`card relative ${isLow ? 'border-orange-300' : isEmpty ? 'border-red-300' : ''}`}>
                {(isLow || isEmpty) && (
                  <div className={`absolute top-3 right-3 p-1.5 rounded-full ${isLow ? 'bg-orange-100' : 'bg-red-100'}`}>
                    <AlertTriangle className={`w-4 h-4 ${isLow ? 'text-orange-600' : 'text-red-600'}`} />
                  </div>
                )}
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold text-gray-900">{product.name}</h3>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {product.category && (
                        <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                          {product.category}
                        </span>
                      )}
                      {product.color && (
                        <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                          {product.color}
                        </span>
                      )}
                      {product.size && (
                        <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                          {product.size}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500">Quantidade</p>
                    <p className={`text-xl font-bold ${isEmpty ? 'text-red-600' : isLow ? 'text-orange-600' : 'text-gray-900'}`}>
                      {product.quantity}
                    </p>
                    <p className="text-xs text-gray-400">Mín: {product.min_quantity}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Preço Custo</p>
                    <p className="text-xl font-bold text-gray-900">{formatCurrency(product.cost_price)}</p>
                    <p className="text-xs text-gray-400">Total: {formatCurrency(product.quantity * product.cost_price)}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-4 pt-4 border-t border-gray-100">
                  <button
                    onClick={() => openMovementModal(product, 'entrada')}
                    className="flex-1 btn btn-secondary btn-sm"
                  >
                    <ArrowUp className="w-4 h-4" />
                    Entrada
                  </button>
                  <button
                    onClick={() => openMovementModal(product, 'saida')}
                    className="flex-1 btn btn-secondary btn-sm"
                    disabled={product.quantity === 0}
                  >
                    <ArrowDown className="w-4 h-4" />
                    Saída
                  </button>
                  <button
                    onClick={() => openEditProductModal(product)}
                    className="p-2 text-gray-400 hover:bg-gray-100 rounded-lg"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => openHistoryModal(product)}
                    className="p-2 text-gray-400 hover:bg-gray-100 rounded-lg"
                  >
                    <History className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Product Modal */}
      {showProductModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">
                {editingProduct ? 'Editar Produto' : 'Novo Produto'}
              </h2>
              <button onClick={() => { setShowProductModal(false); resetProductForm(); }} className="p-2 rounded-lg hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label className="label">Nome do Produto *</label>
                <input
                  type="text"
                  value={productForm.name}
                  onChange={(e) => setProductForm(prev => ({ ...prev, name: e.target.value }))}
                  className="input"
                  placeholder="Nome do produto"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Categoria</label>
                  <select
                    value={productForm.category}
                    onChange={(e) => setProductForm(prev => ({ ...prev, category: e.target.value }))}
                    className="select"
                  >
                    <option value="">Selecione</option>
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Cor</label>
                  <input
                    type="text"
                    value={productForm.color}
                    onChange={(e) => setProductForm(prev => ({ ...prev, color: e.target.value }))}
                    className="input"
                    placeholder="Ex: Preto"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Tamanho</label>
                  <input
                    type="text"
                    value={productForm.size}
                    onChange={(e) => setProductForm(prev => ({ ...prev, size: e.target.value }))}
                    className="input"
                    placeholder="Ex: M, 42"
                  />
                </div>
                <div>
                  <label className="label">Quantidade</label>
                  <input
                    type="number"
                    min="0"
                    value={productForm.quantity}
                    onChange={(e) => setProductForm(prev => ({ ...prev, quantity: parseInt(e.target.value) || 0 }))}
                    className="input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Qtd Mínima</label>
                  <input
                    type="number"
                    min="0"
                    value={productForm.min_quantity}
                    onChange={(e) => setProductForm(prev => ({ ...prev, min_quantity: parseInt(e.target.value) || 0 }))}
                    className="input"
                  />
                </div>
                <div>
                  <label className="label">Preço de Custo</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">R$</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={productForm.cost_price}
                      onChange={(e) => setProductForm(prev => ({ ...prev, cost_price: parseFloat(e.target.value) || 0 }))}
                      className="input pl-9"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="label">Observações</label>
                <textarea
                  value={productForm.notes}
                  onChange={(e) => setProductForm(prev => ({ ...prev, notes: e.target.value }))}
                  className="input min-h-[80px] resize-none"
                  placeholder="Observações..."
                />
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button onClick={() => { setShowProductModal(false); resetProductForm(); }} className="btn btn-secondary">
                Cancelar
              </button>
              <button onClick={handleSaveProduct} className="btn btn-gold">
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Movement Modal */}
      {showMovementModal && movementProduct && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">
                {movementForm.movement_type === 'entrada' ? 'Entrada' : movementForm.movement_type === 'saida' ? 'Saída' : 'Ajuste'} - {movementProduct.name}
              </h2>
              <button onClick={() => { setShowMovementModal(false); setMovementProduct(null); }} className="p-2 rounded-lg hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-center gap-4 p-3 rounded-lg bg-gray-50">
                <Package className="w-8 h-8 text-gray-400" />
                <div>
                  <p className="font-medium">{movementProduct.name}</p>
                  <p className="text-sm text-gray-500">Estoque atual: <span className="font-medium">{movementProduct.quantity}</span></p>
                </div>
              </div>

              <div>
                <label className="label">Quantidade</label>
                <input
                  type="number"
                  min={movementForm.movement_type === 'saida' ? 1 : 0}
                  max={movementForm.movement_type === 'saida' ? movementProduct.quantity : undefined}
                  value={movementForm.quantity}
                  onChange={(e) => setMovementForm(prev => ({ ...prev, quantity: parseInt(e.target.value) || 0 }))}
                  className="input"
                />
              </div>

              <div>
                <label className="label">Observações</label>
                <textarea
                  value={movementForm.notes}
                  onChange={(e) => setMovementForm(prev => ({ ...prev, notes: e.target.value }))}
                  className="input min-h-[60px] resize-none"
                  placeholder="Observações..."
                />
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button onClick={() => { setShowMovementModal(false); setMovementProduct(null); }} className="btn btn-secondary">
                Cancelar
              </button>
              <button onClick={handleMovement} className="btn btn-gold">
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {showHistoryModal && movementProduct && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Histórico - {movementProduct.name}</h2>
              <button onClick={() => { setShowHistoryModal(false); setMovements([]); }} className="p-2 rounded-lg hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {movements.length === 0 ? (
                <p className="text-center text-gray-500 py-8">Nenhuma movimentação registrada</p>
              ) : (
                <div className="space-y-3">
                  {movements.map((movement) => (
                    <div key={movement.id} className="flex items-center gap-4 p-3 rounded-lg bg-gray-50">
                      <div className={`p-2 rounded-lg ${
                        movement.movement_type === 'entrada' ? 'bg-green-100' :
                        movement.movement_type === 'saida' ? 'bg-red-100' : 'bg-blue-100'
                      }`}>
                        {movement.movement_type === 'entrada' ? (
                          <ArrowUp className="w-4 h-4 text-green-600" />
                        ) : movement.movement_type === 'saida' ? (
                          <ArrowDown className="w-4 h-4 text-red-600" />
                        ) : (
                          <RefreshCw className="w-4 h-4 text-blue-600" />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-gray-900 capitalize">{movement.movement_type}</p>
                        <p className="text-sm text-gray-500">
                          {movement.previous_quantity} → {movement.new_quantity} ({movement.quantity > 0 ? '+' : ''}{movement.quantity})
                        </p>
                        {movement.notes && <p className="text-xs text-gray-400 mt-1">{movement.notes}</p>}
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-500">{formatDate(movement.created_at)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
