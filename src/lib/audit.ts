import { supabase } from './supabase';

export async function logAudit(params: {
  userId: string | null;
  userName: string | null;
  module: string;
  action: string;
  recordId?: string;
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  description?: string;
}): Promise<void> {
  const { error } = await supabase.from('audit_logs').insert({
    user_id: params.userId,
    user_name: params.userName,
    module: params.module,
    action: params.action,
    record_id: params.recordId || null,
    old_value: params.oldValue || null,
    new_value: params.newValue || null,
    description: params.description || null,
  });

  if (error) {
    console.error('[audit] Failed to write log:', error.message, params);
  }
}
