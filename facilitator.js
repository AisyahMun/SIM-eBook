const login = document.getElementById('facilitator-login');
const dashboard = document.getElementById('dashboard');
const submit = login.querySelector('button');
const statusLine = document.getElementById('sync-status');
const errorLine = document.getElementById('error');
const roster = document.getElementById('participant-rows');
let dashboardClient;
let live = false;
let refreshVersion = 0;

function showDashboardError(message) {
  errorLine.textContent = message;
  errorLine.hidden = !message;
}

function renderRoster(rows) {
  const finished = rows.filter(row => row.completed_count === 6).length;
  const started = rows.filter(row => row.started_at).length;
  document.getElementById('totals').textContent =
    finished + ' complete · ' + (started - finished) + ' in progress · ' +
    (rows.length - started) + ' not started';

  roster.replaceChildren(...rows.map(row => {
    const tr = document.createElement('tr');
    const cells = [
      'P' + row.participant_no,
      row.completed_count + ' / 6 (' + Math.round(row.completed_count / 6 * 100) + '%)',
      row.completed_count === 6 ? 'Complete' : row.started_at ? 'In progress' : 'Not started',
      row.updated_at ? new Date(row.updated_at).toLocaleString() : '—'
    ];
    cells.forEach(value => { tr.insertCell().textContent = value; });
    return tr;
  }));
}

async function refreshRoster() {
  const version = ++refreshVersion;
  try {
    const { data, error } = await dashboardClient.from('sim_workshop_progress')
      .select('participant_no, completed_count, started_at, updated_at').order('participant_no');
    if (version !== refreshVersion) return;
    if (error || data?.length !== 25) throw new Error('Could not load the 25 participant records.');
    renderRoster(data);
    showDashboardError('');
    statusLine.textContent = (live ? 'Live updates connected' : 'Checking every 15 seconds') +
      ' · Last refreshed ' + new Date().toLocaleTimeString();
  } catch {
    if (version !== refreshVersion) return;
    showDashboardError('Could not refresh the roster. The last successful view may be out of date.');
    statusLine.textContent = 'Update unavailable';
  }
}

function openDashboard(user) {
  if (!isWorkshopAdmin(user)) {
    throw new Error('An ADMIN account is required.');
  }
  login.hidden = true;
  dashboard.hidden = false;
  dashboardClient.channel('sim-workshop-progress')
    .on('postgres_changes', {
      event: 'UPDATE', schema: 'public', table: 'sim_workshop_progress'
    }, refreshRoster)
    .subscribe(state => {
      live = state === 'SUBSCRIBED';
      refreshRoster();
    });
  refreshRoster();
  setInterval(refreshRoster, 15000);
}

async function initDashboard() {
  try {
    dashboardClient = createWorkshopClient();
    login.addEventListener('submit', async event => {
      event.preventDefault();
      submit.disabled = true;
      showDashboardError('');
      const pass = document.getElementById('facilitator-pass');
      try {
        const user = await signInToWorkshop(dashboardClient, 'ADMIN', pass.value);
        openDashboard(user);
        pass.value = '';
      } catch (error) {
        showDashboardError(error.message);
      } finally {
        submit.disabled = false;
      }
    });
    document.getElementById('sign-out').addEventListener('click', async () => {
      const { error } = await dashboardClient.auth.signOut({ scope: 'local' });
      if (error) showDashboardError('Sign-out failed. Try again.');
      else location.reload();
    });
    const { data, error } = await dashboardClient.auth.getSession();
    if (error) throw error;
    if (isWorkshopAdmin(data.session?.user)) openDashboard(data.session.user);
  } catch (error) {
    showDashboardError(error.message);
  } finally {
    submit.disabled = !dashboardClient;
  }
}

initDashboard();
