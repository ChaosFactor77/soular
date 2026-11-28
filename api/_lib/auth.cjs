'use strict';
const { createClient } = require('@supabase/supabase-js');

class AuthenticationError extends Error {
  constructor() { super('Please sign in to continue.'); this.name = 'AuthenticationError'; }
}
function supabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.REACT_APP_SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.REACT_APP_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error('Server Supabase configuration missing.');
  return {url, anonKey};
}
async function authenticatedDatabase(req) {
  const header = req.headers?.authorization;
  const match = typeof header === 'string' && /^Bearer ([A-Za-z0-9._~+\/-]{20,4096})$/.exec(header);
  if (!match) throw new AuthenticationError();
  const token = match[1];
  const {url,anonKey} = supabaseConfig();
  // Never use a service-role key; user JWT enforces database RLS.
  const db = createClient(url,anonKey,{
    auth:{persistSession:false,autoRefreshToken:false},
    global:{headers:{Authorization:'Bearer '+token}}
  });
  const {data,error} = await db.auth.getUser(token);
  if (error || !data?.user?.id) throw new AuthenticationError();
  return {db,user:data.user};
}
module.exports={authenticatedDatabase,AuthenticationError};
