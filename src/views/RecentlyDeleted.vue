<script setup>
import { computed, ref, watch } from 'vue'
import { AlertTriangle, ArchiveRestore, ChevronLeft, ChevronRight, Search, ShieldAlert, Trash2, X } from 'lucide-vue-next'
import { modules } from '../data/schema'
import { useDataStore } from '../stores/data'
import { verifyLocalPassword } from '../auth'

const store = useDataStore()
const query = ref('')
const page = ref(1)
const pageSize = 8
const sortField = ref('deletedAt')
const sortDirection = ref('desc')
const pendingAction = ref(null)
const actionError = ref('')
const actionPassword = ref('')
const isProcessing = ref(false)

const entries = computed(() => {
  const search = query.value.trim().toLowerCase()
  return store.deletedRecords.filter((entry) => {
    const module = modules.find((item) => item.key === entry.moduleKey)
    const haystack = `${entry.recordName} ${module?.label || entry.moduleKey} ${entry.deletedBy} ${JSON.stringify(entry.record)}`.toLowerCase()
    return haystack.includes(search)
  })
})

function moduleName(entry) {
  return modules.find((item) => item.key === entry.moduleKey)?.label || entry.moduleKey
}

const sortedEntries = computed(() => [...entries.value].sort((a, b) => {
  let comparison
  if (sortField.value === 'deletedAt') {
    comparison = (Date.parse(a.deletedAt) || 0) - (Date.parse(b.deletedAt) || 0)
  } else {
    const left = sortField.value === 'module' ? moduleName(a) : a[sortField.value]
    const right = sortField.value === 'module' ? moduleName(b) : b[sortField.value]
    comparison = String(left || '').localeCompare(String(right || ''), undefined, {
      numeric: true,
      sensitivity: 'base',
    })
  }
  return comparison === 0
    ? String(a.id).localeCompare(String(b.id))
    : comparison * (sortDirection.value === 'asc' ? 1 : -1)
}))
const pages = computed(() => Math.max(1, Math.ceil(sortedEntries.value.length / pageSize)))
const pageNumbers = computed(() => {
  const count = Math.min(3, pages.value)
  const start = Math.max(1, Math.min(page.value - 1, pages.value - count + 1))
  return Array.from({ length: count }, (_, index) => start + index)
})
const pagedEntries = computed(() =>
  sortedEntries.value.slice((page.value - 1) * pageSize, page.value * pageSize),
)

watch(query, () => { page.value = 1 })
watch([pages, page], () => { if (page.value > pages.value) page.value = pages.value })

function formatDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Unknown date'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function ask(action, entry) {
  actionError.value = ''
  actionPassword.value = ''
  pendingAction.value = { action, entry }
}

function toggleSort(field) {
  if (sortField.value === field) sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc'
  else {
    sortField.value = field
    sortDirection.value = field === 'deletedAt' ? 'desc' : 'asc'
  }
  page.value = 1
}

function ariaSort(field) {
  return sortField.value !== field ? 'none' : sortDirection.value === 'asc' ? 'ascending' : 'descending'
}

function cancel() {
  if (isProcessing.value) return
  pendingAction.value = null
  actionPassword.value = ''
  actionError.value = ''
}

async function confirmAction() {
  if (!pendingAction.value || isProcessing.value) return
  const action = pendingAction.value
  isProcessing.value = true
  actionError.value = ''
  try {
    if (action.action === 'restore') {
      store.restoreDeleted(action.entry.id)
    } else {
      await verifyLocalPassword(actionPassword.value)
      store.permanentlyDelete(action.entry.id)
    }
    pendingAction.value = null
    actionPassword.value = ''
  } catch (error) {
    console.error('Unable to update Recently Deleted record.', error)
    actionError.value = error instanceof Error ? error.message : 'Unable to complete this action.'
  } finally {
    isProcessing.value = false
  }
}
</script>

<template>
  <div class="page-heading" v-reveal>
    <div>
      <h1>Recently Deleted<span class="heading-period">.</span></h1>
      <p class="page-subtitle">Restore records removed from your workspace or permanently clear them.</p>
    </div>
    <div class="deleted-total"><Trash2 :size="17" /> <span v-count-up="store.deletedRecords.length">{{ store.deletedRecords.length }}</span> archived</div>
  </div>

  <div class="local-demo-notice" role="note" v-reveal>
    <ShieldAlert :size="18" />
    <p><strong>Browser-only storage.</strong> Deleted records and activity history are saved in this browser. Access controls and activity logs are not enforced or stored by a server, and records are not automatically purged.</p>
  </div>

  <section class="panel records-panel deleted-panel" v-reveal>
    <div class="records-toolbar">
      <div class="records-title">
        <h2>Archived records</h2>
        <span class="record-count" v-count-up="entries.length">{{ entries.length }}</span>
      </div>
      <label class="table-search">
        <Search :size="16" />
        <input v-model="query" placeholder="Search deleted records..." aria-label="Search deleted records" />
        <button v-if="query" class="clear-search" aria-label="Clear search" @click="query = ''"><X :size="14" /></button>
      </label>
      <div class="mobile-table-sort">
        <select v-model="sortField" aria-label="Sort archived records by" @change="sortDirection = 'asc'; page = 1">
          <option value="recordName">Record name</option>
          <option value="module">Module</option>
          <option value="deletedAt">Deleted date</option>
          <option value="deletedBy">Deleted by</option>
        </select>
        <button class="btn-secondary" type="button" @click="sortDirection = sortDirection === 'asc' ? 'desc' : 'asc'; page = 1">
          {{ sortDirection === 'asc' ? 'Ascending' : 'Descending' }}
        </button>
      </div>
    </div>

    <div class="table-wrap" role="region" aria-label="Recently deleted records table; scroll horizontally to see all columns" tabindex="0">
      <table class="data-table deleted-table" aria-label="Recently deleted records">
        <thead>
          <tr>
            <th :aria-sort="ariaSort('recordName')"><button class="table-sort" type="button" @click="toggleSort('recordName')">Record <span class="sort-indicator" aria-hidden="true">{{ sortField === 'recordName' ? sortDirection === 'asc' ? '↑' : '↓' : '↕' }}</span></button></th>
            <th :aria-sort="ariaSort('module')"><button class="table-sort" type="button" @click="toggleSort('module')">Module <span class="sort-indicator" aria-hidden="true">{{ sortField === 'module' ? sortDirection === 'asc' ? '↑' : '↓' : '↕' }}</span></button></th>
            <th :aria-sort="ariaSort('deletedAt')"><button class="table-sort" type="button" @click="toggleSort('deletedAt')">Deleted <span class="sort-indicator" aria-hidden="true">{{ sortField === 'deletedAt' ? sortDirection === 'asc' ? '↑' : '↓' : '↕' }}</span></button></th>
            <th :aria-sort="ariaSort('deletedBy')"><button class="table-sort" type="button" @click="toggleSort('deletedBy')">Deleted by <span class="sort-indicator" aria-hidden="true">{{ sortField === 'deletedBy' ? sortDirection === 'asc' ? '↑' : '↓' : '↕' }}</span></button></th>
            <th class="actions-head">ACTIONS</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="entry in pagedEntries" :key="entry.id">
            <td data-label="Record"><strong class="primary-cell">{{ entry.recordName }}</strong></td>
            <td data-label="Module">{{ moduleName(entry) }}</td>
            <td data-label="Deleted">{{ formatDate(entry.deletedAt) }}</td>
            <td data-label="Deleted by">{{ entry.deletedBy || 'Unknown user' }}</td>
            <td class="deleted-actions" data-label="Actions">
              <button class="btn-secondary restore-btn" @click="ask('restore', entry)">
                <ArchiveRestore :size="15" /> Restore
              </button>
              <button class="row-action delete-action" :aria-label="'Permanently delete ' + entry.recordName" title="Permanently delete" @click="ask('permanent', entry)">
                <Trash2 :size="15" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="!entries.length" class="empty-state">
        <div class="empty-icon"><Trash2 :size="22" /></div>
        <strong>{{ query ? 'No deleted records found' : 'Nothing here yet' }}</strong>
        <span>{{ query ? 'Try another search.' : 'Records moved to Recently Deleted will appear here.' }}</span>
        <button v-if="query" class="btn-secondary" @click="query = ''">Clear search</button>
      </div>
    </div>
    <div class="records-footer">
      <span>Showing <strong>{{ sortedEntries.length ? ((page - 1) * pageSize + 1) : 0 }}–{{ Math.min(page * pageSize, sortedEntries.length) }}</strong> of <strong>{{ sortedEntries.length }}</strong> archived records</span>
      <div class="pagination" role="navigation" aria-label="Pagination">
        <button class="page-btn" :disabled="page <= 1" @click="page--" aria-label="Previous page"><ChevronLeft :size="16" /></button>
        <button v-for="number in pageNumbers" :key="number" class="page-btn" :class="{ current: page === number }" :aria-current="page === number ? 'page' : undefined" @click="page = number">{{ number }}</button>
        <button class="page-btn" :disabled="page >= pages" @click="page++" aria-label="Next page"><ChevronRight :size="16" /></button>
      </div>
    </div>
  </section>

  <section class="panel activity-panel" v-reveal>
    <div class="panel-header">
      <div>
        <h2>Deletion activity</h2>
        <p>Recent archive, restore, and permanent-delete actions on this device.</p>
      </div>
    </div>
    <div v-if="store.activityLog.length" class="activity-list">
      <div v-for="event in store.activityLog.slice(0, 8)" :key="event.id" class="activity-row">
        <span class="activity-mark"><ArchiveRestore :size="15" /></span>
        <div class="activity-copy">
          <strong>{{ event.action }} · {{ event.recordName }}</strong>
          <span>{{ event.actor || 'Unknown user' }} · {{ moduleName({ moduleKey: event.moduleKey }) }} · {{ formatDate(event.occurredAt) }}</span>
        </div>
      </div>
    </div>
    <div v-else class="activity-empty">Deletion activity will appear here.</div>
  </section>

  <div v-if="pendingAction" class="modal-backdrop" @click.self="cancel">
    <section class="confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="deleted-confirm-title">
      <div class="confirm-icon"><AlertTriangle :size="21" /></div>
      <h2 id="deleted-confirm-title">{{ pendingAction.action === 'restore' ? 'Restore this record?' : 'Permanently delete this record?' }}</h2>
      <p v-if="pendingAction.action === 'restore'"><strong>{{ pendingAction.entry.recordName }}</strong> will be returned to {{ moduleName(pendingAction.entry).toLowerCase() }} records.</p>
      <p v-else><strong>{{ pendingAction.entry.recordName }}</strong> will be removed from this browser and cannot be recovered.</p>
      <form @submit.prevent="confirmAction">
        <div v-if="pendingAction.action === 'permanent'" class="form-field removal-password-field">
          <label for="permanent-delete-password">Confirm your password</label>
          <input id="permanent-delete-password" v-model="actionPassword" type="password"
            name="password" autocomplete="current-password" required :disabled="isProcessing" />
        </div>
        <div v-if="actionError" class="form-error" role="alert">{{ actionError }}</div>
        <div class="modal-actions">
          <button class="btn-secondary" type="button" :disabled="isProcessing" @click="cancel">Cancel</button>
          <button v-if="pendingAction.action === 'restore'" class="btn-primary" type="button" :disabled="isProcessing" @click="confirmAction">
            <ArchiveRestore :size="15" /> {{ isProcessing ? 'Restoring...' : 'Restore record' }}
          </button>
          <button v-else class="btn-danger" type="submit" :disabled="isProcessing">
            <Trash2 :size="15" /> {{ isProcessing ? 'Verifying...' : 'Delete permanently' }}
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
</style>
