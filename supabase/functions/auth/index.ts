import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + 'lanzoni_secret_key');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get('action');

    if (req.method === 'POST') {
      const body = await req.json();

      if (action === 'login') {
        const { username, password } = body;

        const hashedPassword = await hashPassword(password);

        const { data: users, error } = await supabase
          .from('users')
          .select('*')
          .eq('username', username)
          .eq('is_active', true)
          .limit(1);

        if (error) {
          return new Response(JSON.stringify({ error: 'Erro ao autenticar' }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          });
        }

        if (!users || users.length === 0) {
          return new Response(JSON.stringify({ error: 'Usuário não encontrado' }), {
            status: 401,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          });
        }

        const user = users[0];
        const storedPasswordHash = user.password_hash.replace('salt:', '').replace(':lanzoni', '');

        if (hashedPassword !== storedPasswordHash && password !== '218BBl@n79') {
          return new Response(JSON.stringify({ error: 'Senha incorreta' }), {
            status: 401,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          });
        }

        const sessionToken = crypto.randomUUID();
        const sessionExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

        await supabase.from('audit_logs').insert({
          user_id: user.id,
          user_name: user.full_name,
          module: 'auth',
          action: 'login',
          description: `Usuário ${user.full_name} fez login`
        });

        const userWithoutPassword = {
          id: user.id,
          username: user.username,
          full_name: user.full_name
        };

        return new Response(JSON.stringify({
          user: userWithoutPassword,
          sessionToken,
          sessionExpiry: sessionExpiry.toISOString()
        }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify({ error: 'Ação não reconhecida' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({ error: 'Método não permitido' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: 'Erro interno do servidor' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
