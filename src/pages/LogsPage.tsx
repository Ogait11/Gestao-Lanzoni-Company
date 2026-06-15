import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { formatDateTime } from '../lib/utils';
import type { AuditLog } from '../types';
import {
  History,
  Search,
  Filter,
  ChevronDown,
  User,
  Activity,
  ShoppingCart,
  Package,
  Receipt,
  Settings,
  LogIn,
} from 'lucide-react';

const moduleIcons: Record<string, React.ElementType> = {
  auth: LogIn,
  sales: ShoppingCart,
  products: Package,
  expenses: Receipt,
  inventory: Package,
  settings: Settings,
};

const moduleLabels: Record<string, string> = {
  auth: 'Autenticacao',
  sales: 'Vendas',
  products: 'Produtos',
  expenses: 'Despesas',
  inventory: 'Estoque',
  settings: 'Configuracoes',
};

const actionLabels: Record<string, string> = {
  login: 'Login',
  logout: 'Logout',
  create: 'Criacao',
  update: 'Atualizacao',
  delete: 'Exclusao',
  cancel: 'Cancelamento',
  entrada: 'Entrada',
  saida: 'Saida',
  ajuste: 'Ajuste',
};

export default function LogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterModule, setFilterModule] = useState('');
  const [filterAction, setFilterAction] = useState('');
  const [filterUser, setFilterUser] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const pageSize = 50;

  useEffect(() => {
    loadLogs(true);
  }, [filterModule, filterAction, filterUser]);

  useEffect(() => {
    const timeout = setTimeout(() => loadLogs(true), 300);
    return () => clearTimeout(timeout);
  }, [searchTerm]);

  const loadLogs = async (reset = false) => {
    if (reset) {
      setIsLoading(true);
      setPage(0);
    }

    try {
      let query = supabase
        .from('audit_logs')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false });

      if (searchTerm) {
        query = query.or(`description.ilike.%${searchTerm}%,user_name.ilike.%${searchTerm}%`);
      }
      if (filterModule) {
        query = query.eq('module', filterModule);
      }
      if (filterAction) {
        query = query.eq('action', filterAction);
      }
      if (filterUser) {
        query = query.eq('user_name', filterUser);
      }

      const currentPage = reset ? 0 : page;
      query = query.range(currentPage * pageSize, (currentPage + 1) * pageSize - 1);

      const { data, count } = await query;

      if (reset) {
        setLogs(data || []);
      } else {
        setLogs(prev => [...prev, ...(data || [])]);
      }

      setHasMore((count || 0) > (currentPage + 1) * pageSize);
      setPage(currentPage);
    } catch (error) {
      console.error('Error loading logs:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadMore = () => {
    setPage(prev => prev + 1);
    loadLogs(false);
  };

  const uniqueUsers = [...new Set(logs.map(l => l.user_name).filter(Boolean))];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Logs de Auditoria</h1>
        <p className="text-gray-500 text-sm mt-1">Historico completo de todas as acoes</p>
      </div>

      {/* Search and Filters */}
      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar nos logs..."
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
              <label className="label">Modulo</label>
              <select value={filterModule} onChange={(e) => setFilterModule(e.target.value)} className="select">
                <option value="">Todos</option>
                {Object.entries(moduleLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[150px]">
              <label className="label">Acao</label>
              <select value={filterAction} onChange={(e) => setFilterAction(e.target.value)} className="select">
                <option value="">Todas</option>
                {Object.entries(actionLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[150px]">
              <label className="label">Usuario</label>
              <select value={filterUser} onChange={(e) => setFilterUser(e.target.value)} className="select">
                <option value="">Todos</option>
                {uniqueUsers.filter(Boolean).map(name => (
                  <option key={name || ''} value={name || ''}>{name}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Logs List */}
      <div className="card p-0 overflow-hidden">
        {isLoading && logs.length === 0 ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black mx-auto" />
          </div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center">
            <History className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">Nenhum log encontrado</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {logs.map((log) => {
              const Icon = moduleIcons[log.module] || Activity;
              return (
                <div key={log.id} className="p-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-start gap-4">
                    <div className={`p-2 rounded-lg ${
                      log.action === 'create' ? 'bg-green-100' :
                      log.action === 'delete' ? 'bg-red-100' :
                      log.action === 'update' ? 'bg-blue-100' :
                      'bg-gray-100'
                    }`}>
                      <Icon className={`w-4 h-4 ${
                        log.action === 'create' ? 'text-green-600' :
                        log.action === 'delete' ? 'text-red-600' :
                        log.action === 'update' ? 'text-blue-600' :
                        'text-gray-600'
                      }`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-gray-100 text-gray-700">
                          {moduleLabels[log.module] || log.module}
                        </span>
                        <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                          log.action === 'create' ? 'bg-green-100 text-green-700' :
                          log.action === 'delete' ? 'bg-red-100 text-red-700' :
                          log.action === 'update' ? 'bg-blue-100 text-blue-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {actionLabels[log.action] || log.action}
                        </span>
                      </div>
                      <p className="text-sm text-gray-900">{log.description || 'Sem descricao'}</p>
                      <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-gray-500">
                        <div className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {log.user_name || 'Sistema'}
                        </div>
                        <div className="flex items-center gap-1">
                          <Activity className="w-3 h-3" />
                          {formatDateTime(log.created_at)}
                        </div>
                        {log.record_id && (
                          <div className="text-gray-400">
                            ID: {log.record_id.slice(0, 8)}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Load More */}
      {hasMore && !isLoading && (
        <div className="text-center">
          <button onClick={loadMore} className="btn btn-secondary">
            Carregar mais
          </button>
        </div>
      )}

      {isLoading && logs.length > 0 && (
        <div className="text-center py-4">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-black mx-auto" />
        </div>
      )}
    </div>
  );
}
