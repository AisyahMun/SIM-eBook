function isParticipantId(value) {
  return /^P([1-9]|1[0-9]|2[0-5])$/.test(value);
}

function isWorkshopAdmin(user) {
  return user?.app_metadata?.workshop_role === 'facilitator';
}

function createWorkshopClient() {
  const { url, publishableKey } = window.WORKSHOP_CONFIG || {};
  if (!window.supabase || !url || url.includes('YOUR-PROJECT') ||
      !publishableKey?.startsWith('sb_publishable_') || publishableKey.includes('REPLACE_ME')) {
    throw new Error('Workshop sign-in is unavailable. Contact the facilitator.');
  }
  return window.supabase.createClient(url, publishableKey, {
    auth: { storageKey: 'sim-ebook-participant', storage: window.sessionStorage, detectSessionInUrl: false }
  });
}

async function signInToWorkshop(client, identity, password) {
  const account = identity === 'ADMIN' ? 'facilitator' : identity.toLowerCase();
  const { data, error } = await client.auth.signInWithPassword({
    email: account + '@simebook.example.com', password
  });
  if (error || !data.user) {
    throw new Error('Sign-in failed. Check your ID and passcode, then try again.');
  }
  return data.user;
}
