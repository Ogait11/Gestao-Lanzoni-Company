import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { logAudit } from '../lib/audit';
import type { CompanySettings } from '../types';
import { Building2, Phone, Mail, MapPin, Save, Loader2 } from 'lucide-react';

export default function SettingsPage() {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [formData, setFormData] = useState({
    company_name: '',
    phone: '',
    email: '',
    address: '',
  });
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('company_settings')
        .select('*')
        .limit(1)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data) {
        setSettings(data);
        setFormData({
          company_name: data.company_name || '',
          phone: data.phone || '',
          email: data.email || '',
          address: data.address || '',
        });
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSuccess(false);
    try {
      if (settings) {
        const { error } = await supabase
          .from('company_settings')
          .update({
            company_name: formData.company_name,
            phone: formData.phone || null,
            email: formData.email || null,
            address: formData.address || null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', settings.id);

        if (error) throw error;

        await logAudit({
          userId: user?.id || null,
          userName: user?.full_name || null,
          module: 'settings',
          action: 'update',
          description: 'Configuracoes da empresa atualizadas',
        });
      } else {
        const { error } = await supabase.from('company_settings').insert({
          company_name: formData.company_name,
          phone: formData.phone || null,
          email: formData.email || null,
          address: formData.address || null,
        });

        if (error) throw error;

        await logAudit({
          userId: user?.id || null,
          userName: user?.full_name || null,
          module: 'settings',
          action: 'create',
          description: 'Configuracoes da empresa criadas',
        });
      }

      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
      loadSettings();
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Erro ao salvar configuracoes');
    } finally {
      setIsSaving(false);
    }
  };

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
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Configuracoes</h1>
        <p className="text-gray-500 text-sm mt-1">Configuracoes da empresa</p>
      </div>

      {/* Settings Form */}
      <div className="card max-w-2xl">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-200">
          <div className="p-2 rounded-lg bg-gold-100">
            <Building2 className="w-5 h-5 text-gold-600" />
          </div>
          <div>
            <h2 className="font-semibold text-gray-900">Dados da Empresa</h2>
            <p className="text-sm text-gray-500">Informe os dados da sua empresa</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="label">Nome da Empresa</label>
            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={formData.company_name}
                onChange={(e) => setFormData(prev => ({ ...prev, company_name: e.target.value }))}
                className="input pl-10"
                placeholder="Nome da empresa"
              />
            </div>
          </div>

          <div>
            <label className="label">Telefone</label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                className="input pl-10"
                placeholder="(11) 99999-9999"
              />
            </div>
          </div>

          <div>
            <label className="label">E-mail</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                className="input pl-10"
                placeholder="contato@empresa.com"
              />
            </div>
          </div>

          <div>
            <label className="label">Endereco</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
              <textarea
                value={formData.address}
                onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                className="input pl-10 min-h-[80px] resize-none"
                placeholder="Endereco completo"
              />
            </div>
          </div>

          <div className="flex items-center gap-4 pt-4">
            <button
              onClick={handleSave}
              disabled={isSaving || !formData.company_name}
              className="btn btn-gold"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Salvar
            </button>
            {success && (
              <span className="text-sm text-green-600">Configuracoes salvas com sucesso!</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
