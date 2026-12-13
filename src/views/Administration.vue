<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { AlertTriangle, CircleAlert, Clock3, KeyRound, ShieldCheck, Trash2, Users } from 'lucide-vue-next'
import {
  getLocalAccountDirectory,
  getRoleLabel,
  getSignInActivity,
  removeLocalAccount,
  verifyLocalPassword,
} from '../auth'

const router = useRouter()
const loadError = ref('')
let accounts = []
let activity = []
try {
  accounts = getLocalAccountDirectory()
  activity = getSignInActivity()
} catch (error) {
  loadError.value = error instanceof Error ? error.message : 'Unable to load administration data.'
}

const members = ref(accounts)
const signInActivity = ref(activity)
const pendingRemoval = ref(null)
const removalError = ref('')
const removalPassword = ref('')
const isRemoving = ref(false)
const signInEnabledCount = computed(() =>
  members.value.filter((member) => member.canSignIn).length,
)
const signInCount = computed(() => signInActivity.value.length)
const currentMember = computed(() => {
  const latest = signInActivity.value[0]
  return latest ? latest.displayName || latest.email : 'No sign-ins recorded'
})

function formatDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Unknown date'
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date)
}

function accessLabel(role) {
  return role === 'administrator'
    ? 'Full workspace access'
    : 'Assigned module access'
}

function askToRemove(member) {
  removalError.value = ''
  removalPassword.value = ''
  pendingRemoval.value = member
}

function cancelRemoval() {
  if (isRemoving.value) return
  pendingRemoval.value = null
  removalError.value = ''
  removalPassword.value = ''
}

async function confirmRemoval() {
  if (!pendingRemoval.value || isRemoving.value) return
  removalError.value = ''
  isRemoving.value = true
  try {
    const member = pendingRemoval.value
    await verifyLocalPassword(removalPassword.value)
    const { wasActive } = removeLocalAccount(member.email)
    members.value = members.value.filter(
      (account) => account.email !== member.email,
    )
    pendingRemoval.value = null
    removalPassword.value = ''
    if (wasActive) {
      await router.replace('/login')
    }
  } catch (error) {
    removalError.value = error instanceof Error
      ? error.message
      : 'Unable to remove this account.'
  } finally {
    isRemoving.value = false
  }
}
</script>

<template>
  <div class="page-heading">
    <div>
      <h1>Member access<span class="heading-period">.</span></h1>
      <p class="page-subtitle">Review who can sign in and track successful website sign-ins.</p>
    </div>
  </div>

  <div v-if="loadError" class="data-note" role="alert">
    <CircleAlert :size="16" />
    <span><strong>Administration data could not be loaded:</strong> {{ loadError }}</span>
  </div>

  <div class="administration-summary">
    <section class="summary-card">
      <span class="summary-icon"><Users :size="19" /></span>
      <div><strong>{{ members.length }}</strong><span>Registered members</span></div>
    </section>
    <section class="summary-card">
      <span class="summary-icon green"><KeyRound :size="19" /></span>
      <div><strong>{{ signInEnabledCount }}</strong><span>Can sign in</span></div>
    </section>
    <section class="summary-card">
      <span class="summary-icon amber"><Clock3 :size="19" /></span>
      <div><strong>{{ signInCount }}</strong><span>Recorded sign-ins</span></div>
    </section>
    <section class="summary-card">
      <span class="summary-icon blue"><ShieldCheck :size="19" /></span>
      <div><strong>{{ currentMember }}</strong><span>Latest sign-in</span></div>
    </section>
  </div>

  <section class="panel administration-panel">
    <div class="panel-header">
      <div>
        <h2>Member accounts</h2>
        <p>Browser-local accounts with workspace access.</p>
      </div>
      <span class="member-count">{{ signInEnabledCount }} enabled</span>
    </div>
    <div class="table-wrap" role="region" aria-label="Members with sign-in access" tabindex="0">
      <table class="data-table administration-table">
        <thead>
          <tr>
            <th>Member</th>
            <th>Role</th>
            <th>Workspace access</th>
            <th class="account-action-head">Account action</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="member in members" :key="member.email">
            <td data-label="Member">
              <strong class="primary-cell">{{ member.displayName || member.email }}</strong>
              <span class="member-email">{{ member.email }}</span>
            </td>
            <td data-label="Role">{{ getRoleLabel(member.role) }}</td>
            <td data-label="Workspace access">{{ accessLabel(member.role) }}</td>
            <td data-label="Account action" class="account-action-cell">
              <button class="remove-account-btn" type="button" @click="askToRemove(member)">
                <Trash2 :size="15" /> Remove account
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="!members.length" class="empty-state">
        <div class="empty-icon"><Users :size="22" /></div>
        <strong>No members found</strong>
        <span>Create an account to add a member to this browser.</span>
      </div>
    </div>
  </section>

  <section class="panel administration-panel">
    <div class="panel-header">
      <div>
        <h2>Who signed in</h2>
        <p>Successful sign-ins saved on this browser. The latest 100 events are kept.</p>
      </div>
      <span class="member-count">{{ signInCount }} events</span>
    </div>
    <div class="table-wrap" role="region" aria-label="Successful sign-in history" tabindex="0">
      <table class="data-table administration-table">
        <thead>
          <tr>
            <th>Member</th>
            <th>Role</th>
            <th>Signed in</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="entry in signInActivity" :key="entry.id">
            <td data-label="Member">
              <strong class="primary-cell">{{ entry.displayName || entry.email }}</strong>
              <span class="member-email">{{ entry.email }}</span>
            </td>
            <td data-label="Role">{{ getRoleLabel(entry.role) }}</td>
            <td data-label="Signed in">{{ formatDate(entry.signedInAt) }}</td>
          </tr>
        </tbody>
      </table>
      <div v-if="!signInActivity.length" class="empty-state">
        <div class="empty-icon"><Clock3 :size="22" /></div>
        <strong>No sign-ins recorded</strong>
        <span>Successful sign-ins will appear here.</span>
      </div>
    </div>
  </section>

  <div class="local-demo-notice" role="note">
    <ShieldCheck :size="18" />
    <p><strong>Browser-only administration.</strong> Member access and sign-in history are stored on this device. This is not server-side authentication or an audit trail.</p>
  </div>

  <div v-if="pendingRemoval" class="modal-backdrop" @click.self="cancelRemoval">
    <section class="confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="remove-account-title">
      <div class="confirm-icon"><AlertTriangle :size="21" /></div>
      <h2 id="remove-account-title">Remove this account?</h2>
      <p>
        <strong>{{ pendingRemoval.displayName || pendingRemoval.email }}</strong>
        will no longer be able to sign in or access the workspace.
      </p>
      <form @submit.prevent="confirmRemoval">
        <div class="form-field removal-password-field">
          <label for="removal-password">Confirm your password</label>
          <input
            id="removal-password"
            v-model="removalPassword"
            type="password"
            name="password"
            autocomplete="current-password"
            required
            :disabled="isRemoving"
          />
        </div>
        <div v-if="removalError" class="data-note" role="alert">
          <CircleAlert :size="16" /><span>{{ removalError }}</span>
        </div>
        <div class="modal-actions">
          <button class="btn-secondary" type="button" :disabled="isRemoving" @click="cancelRemoval">Cancel</button>
          <button class="btn-danger" type="submit" :disabled="isRemoving">
            <Trash2 :size="15" /> {{ isRemoving ? 'Verifying...' : 'Remove account' }}
          </button>
        </div>
      </form>
    </section>
  </div>
</template>

<style scoped>
.removal-password-field {
  margin-top: 18px;
  text-align: left;
}
.administration-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}
.summary-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px;
  border: 1px solid #e1e7ec;
  border-radius: 13px;
  background: #fff;
  box-shadow: 0 8px 24px rgb(40 62 78 / 5%);
}
.summary-icon {
  display: grid;
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 10px;
  color: #397cbd;
  background: #edf5fc;
}
.summary-icon.green { color: #2e7d57; background: #eaf7f0; }
.summary-icon.amber { color: #9a692c; background: #fff4df; }
.summary-icon.blue { color: #4a68a8; background: #eef2ff; }
.summary-card div {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
}
.summary-card strong {
  overflow: hidden;
  color: #26352e;
  font-size: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.summary-card div span {
  color: #718078;
  font-size: 10px;
}
.administration-panel { margin-bottom: 18px; }
.member-count {
  padding: 6px 10px;
  border-radius: 999px;
  color: #397cbd;
  background: #edf5fc;
  font-size: 10px;
  font-weight: 700;
}
.member-email {
  display: block;
  margin-top: 3px;
  color: #718078;
  font-size: 10px;
}
.administration-table td,
.administration-table th {
  white-space: nowrap;
}
.account-action-head {
  text-align: right;
}
.account-action-cell {
  text-align: right;
}
.remove-account-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 34px;
  padding: 0 11px;
  border: 1px solid #efc8c2;
  border-radius: 7px;
  color: #b33e33;
  background: #fff1ee;
  font-size: 11px;
  font-weight: 700;
}
.remove-account-btn:hover {
  border-color: #d9786d;
  background: #ffe5e1;
}
html.theme-dark .remove-account-btn {
  border-color: var(--dark-slate);
  color: var(--dark-peach);
  background: var(--dark-blue);
}
html.theme-dark .remove-account-btn:hover {
  border-color: var(--dark-warm);
  background: var(--dark-slate);
}
html.theme-dark .summary-card {
  border-color: var(--dark-slate);
  background: rgb(43 72 105 / 96%);
  box-shadow: 0 12px 30px rgb(0 0 0 / 20%);
}
html.theme-dark .summary-card strong {
  color: var(--dark-peach);
}
html.theme-dark .summary-card div span,
html.theme-dark .member-email {
  color: var(--dark-warm);
}
html.theme-dark .member-count {
  color: var(--dark-cream);
  background: var(--dark-slate);
}
html.theme-dark .summary-icon {
  color: var(--dark-cream);
  background: var(--dark-slate);
}
html.theme-dark .summary-icon.green {
  color: var(--dark-cream);
  background: var(--dark-blue);
}
html.theme-dark .summary-icon.amber {
  color: var(--dark-peach);
  background: var(--dark-slate);
}
html.theme-dark .summary-icon.blue {
  color: var(--dark-warm);
  background: var(--dark-navy);
}
@media (max-width: 900px) {
  .administration-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 600px) {
  .administration-summary { grid-template-columns: 1fr; }
}
</style>
