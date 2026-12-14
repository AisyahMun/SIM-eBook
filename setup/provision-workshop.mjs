import { randomBytes } from 'node:crypto';
import { open, readFile, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const { WORKSHOP_SUPABASE_URL: url, WORKSHOP_SUPABASE_SECRET: secret,
  WORKSHOP_SUPABASE_PUBLISHABLE: publishable } = process.env;
if (!url || !secret?.startsWith('sb_secret_') || !publishable?.startsWith('sb_publishable_')) {
  throw new Error('Set WORKSHOP_SUPABASE_URL, WORKSHOP_SUPABASE_SECRET and WORKSHOP_SUPABASE_PUBLISHABLE.');
}
const endpoint = new URL(url);
if (endpoint.protocol !== 'https:' || !/^[a-z0-9]+\.supabase\.co$/.test(endpoint.hostname)) {
  throw new Error('Use the Supabase Project URL ending in .supabase.co.');
}
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(endpoint.origin, secret, clientOptions);
const verifier = createClient(endpoint.origin, publishable, clientOptions);
const filename = resolve('workshop-private-credentials.json');
const identities = Array.from({ length: 25 }, (_, index) => 'P' + (index + 1)).concat('FACILITATOR');

async function writePrivate(path, data) {
  const file = await open(path, 'wx', 0o600);
  try {
    await file.writeFile(JSON.stringify(data, null, 2) + '\n');
    await file.sync();
  } finally {
    await file.close();
  }
}

async function loadManifest() {
  try {
    const data = JSON.parse(await readFile(filename, 'utf8'));
    if (data.project !== endpoint.origin ||
        data.accounts?.map(account => account.id).join(',') !== identities.join(',') ||
        data.accounts.some(account => !/^[a-f0-9]{20}$/.test(account.passcode))) {
      throw new Error('The saved credential list does not match this project or roster.');
    }
    return data;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const data = {
      project: endpoint.origin,
      accounts: identities.map(id => ({ id, passcode: randomBytes(10).toString('hex') }))
    };
    await writePrivate(filename, data);
    return data;
  }
}

const lockPath = filename + '.lock';
const lock = await open(lockPath, 'wx', 0o600);
try {
  const manifest = await loadManifest();
  for (const account of manifest.accounts) {
    if (account.provisioned) continue;
    const email = account.id.toLowerCase() + '@simebook.example.com';
    const claims = isFacilitator(account.id)
      ? { workshop_role: 'facilitator' }
      : { workshop_participant: account.id };
    const { error } = await admin.auth.admin.createUser({
      email, password: account.passcode, email_confirm: true, app_metadata: claims
    });
    if (error) {
      if (!['email_exists', 'user_already_exists'].includes(error.code)) {
        throw new Error('Account setup stopped at ' + account.id + '. ' + error.message);
      }
      const { data } = await verifier.auth.signInWithPassword({ email, password: account.passcode });
      const matches = Object.entries(claims).every(([key, value]) => data?.user?.app_metadata?.[key] === value);
      if (!matches) throw new Error('An existing account conflicts with ' + account.id + '. Use the original credential file or a fresh project.');
    }
    account.provisioned = true;
    const temporary = filename + '.' + randomBytes(6).toString('hex') + '.tmp';
    await writePrivate(temporary, manifest);
    await rename(temporary, filename);
    console.log('Ready: ' + account.id);
  }
  console.log('Credentials saved in workshop-private-credentials.json. Keep this file private.');
} finally {
  await lock.close();
  const { unlink } = await import('node:fs/promises');
  await unlink(lockPath);
}

function isFacilitator(identity) {
  return identity === 'FACILITATOR';
}
