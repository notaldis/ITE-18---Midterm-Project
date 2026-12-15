<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Search, Plus, Download, Pencil, Trash2, X, ChevronLeft, ChevronRight, SlidersHorizontal, PackageOpen, AlertCircle, CheckCircle2 } from 'lucide-vue-next'
import { modules, options } from '../data/schema'
import { useDataStore } from '../stores/data'
import { canDeleteRecords, canManageModule, getLocalRole, getRoleScope, scopedRecords, verifyLocalPassword } from '../auth'
const route = useRoute(), store = useDataStore(), query = ref(''), statusFilter = ref('All'), modalOpen = ref(false), editingIndex = ref(-1), form = reactive({}), formError = ref(''), deleteError = ref(''), deleteTarget = ref(null), deletePassword = ref(''), isSaving = ref(false), isDeleting = ref(false), page = ref(1), pageSize = 8, sortField = ref(''), sortDirection = ref('asc')
const moduleDef = computed(() => modules.find(m => m.key === route.params.module) || modules[0])
const activeRole = computed(() => getLocalRole())
const rows = computed(() => scopedRecords(store.records, moduleDef.value.key, activeRole.value))
const canManage = computed(() => canManageModule(moduleDef.value.key, activeRole.value))
const canDelete = computed(() => canDeleteRecords(activeRole.value))
const primaryKey = computed(() => moduleDef.value.fields[0][0])
const visibleFields = computed(() => moduleDef.value.fields.map(f => f[0]))
const filtered = computed(() => rows.value.filter(row => { const matches = visibleFields.value.some(field => String(row[field] ?? '').toLowerCase().includes(query.value.toLowerCase())); const status = String(row.StatusName || row.Status || ''); return matches && (statusFilter.value === 'All' || status === statusFilter.value) }))
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)))
const sorted = computed(() => {
    if (!sortField.value) return filtered.value
    const field = sortField.value
    const type = moduleDef.value.fields.find(([name]) => name === field)?.[1]
    return filtered.value
        .map((row, index) => ({ row, index }))
        .sort((a, b) => {
            const left = a.row[field]
            const right = b.row[field]
            let comparison
            if (type === 'number' && Number.isFinite(Number(left)) && Number.isFinite(Number(right))) {
                comparison = Number(left) - Number(right)
            } else if (type === 'date') {
                comparison = (Date.parse(left) || 0) - (Date.parse(right) || 0)
            } else {
                comparison = String(left ?? '').localeCompare(String(right ?? ''), undefined, { numeric: true, sensitivity: 'base' })
            }
            return comparison === 0
                ? a.index - b.index
                : comparison * (sortDirection.value === 'asc' ? 1 : -1)
        })
        .map(({ row }) => row)
})
const pageNumbers = computed(() => {
    const count = Math.min(3, pages.value)
    const start = Math.max(1, Math.min(page.value - 1, pages.value - count + 1))
    return Array.from({ length: count }, (_, index) => start + index)
})
const paged = computed(() => sorted.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch(() => route.params.module, () => { query.value = ''; statusFilter.value = 'All'; page.value = 1; sortField.value = ''; sortDirection.value = 'asc'; modalOpen.value = false })
watch([query, statusFilter], () => page.value = 1)
watch([pages, page], () => { if (page.value > pages.value) page.value = pages.value })
function fieldLabel(field) { return field.replaceAll('_', ' ').replace(/([a-z])([A-Z])/g, '$1 $2') }
function employeeInitials(row) {
    return [row.FirstName, row.LastName]
        .filter(Boolean)
        .map(name => String(name).trim().charAt(0))
        .join('')
        .toUpperCase() || 'U'
}
function employeeAvatarTone(row) {
    return Math.abs(Number(row.Employee_ID) || 0) % 5
}
function ariaSort(field) { return sortField.value !== field ? 'none' : sortDirection.value === 'asc' ? 'ascending' : 'descending' }
function toggleSort(field) {
    if (sortField.value === field) sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc'
    else { sortField.value = field; sortDirection.value = 'asc' }
    page.value = 1
}
function rowKey(row) { return moduleDef.value.key === 'workorderparts' ? `${row.WorkOrder_ID}-${row.Item_ID}` : row[primaryKey.value] }
function openAdd() { editingIndex.value = -1; formError.value = ''; Object.keys(form).forEach(k => delete form[k]); moduleDef.value.fields.forEach(([name, type]) => { form[name] = type === 'number' ? '' : name === 'Status' ? 'Open' : '' }); modalOpen.value = true }
function openEdit(row) { editingIndex.value = rows.value.indexOf(row); formError.value = ''; Object.keys(form).forEach(k => delete form[k]); Object.assign(form, JSON.parse(JSON.stringify(row))); modalOpen.value = true }
async function save() {
    formError.value = ''
    for (const [name, type] of moduleDef.value.fields) {
        const generatedId = name === primaryKey.value && type === 'number' && moduleDef.value.key !== 'workorderparts'
        if (generatedId) continue
        if (type.startsWith('select:')) {
            if (!String(form[name] ?? '').trim()) { formError.value = `${name.replaceAll('_', ' ')} is required.`; return }
            continue
        }
        if (type !== 'number' && !String(form[name] ?? '').trim() && name !== 'ResolvedAt') { formError.value = `${name.replaceAll('_', ' ')} is required.`; return }
        if (type === 'email' && form[name] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form[name])) { formError.value = 'Enter a valid email address.'; return }
        if (type === 'number' && form[name] !== '' && Number(form[name]) < 0) { formError.value = `${name.replaceAll('_', ' ')} cannot be negative.`; return }
    }
    const row = { ...form }
    moduleDef.value.fields.forEach(([name, type]) => { if (type === 'number' && row[name] !== '') row[name] = Number(row[name]) })
    if (row.ResolvedAt === '') row.ResolvedAt = null
    if (editingIndex.value < 0 && moduleDef.value.key !== 'workorderparts') delete row[primaryKey.value]
    isSaving.value = true
    try {
        if (editingIndex.value < 0) await store.add(moduleDef.value.key, row)
        else await store.update(moduleDef.value.key, rows.value[editingIndex.value], row)
        modalOpen.value = false
    } catch (error) {
        console.error('Unable to save workspace record.', error)
        formError.value = error instanceof Error ? error.message : 'Unable to save this record.'
    } finally {
        isSaving.value = false
    }
}
function confirmDelete(row) { deleteError.value = ''; deletePassword.value = ''; deleteTarget.value = row }
function cancelDelete() {
    if (isDeleting.value) return
    deleteTarget.value = null
    deletePassword.value = ''
    deleteError.value = ''
}
function recordName(row) {
    return row.ItemName || row.SerialNumber || row.WorkOrder_ID && `Work order #${row.WorkOrder_ID}`
        || row.FirstName && `${row.FirstName} ${row.LastName || ''}`.trim()
        || row.SupplierName || row.BrandName || row.LocationName || row.StatusName
        || row.RoleType || row.PriorityLevel || `${moduleDef.value.singular} #${row[primaryKey.value]}`
}
async function remove() {
    if (!deleteTarget.value || isDeleting.value) return
    const target = deleteTarget.value
    isDeleting.value = true
    deleteError.value = ''
    try {
        await verifyLocalPassword(deletePassword.value)
        await store.remove(moduleDef.value.key, target)
        deleteTarget.value = null
        deletePassword.value = ''
    } catch (error) {
        console.error('Unable to delete workspace record.', error)
        deleteError.value = error instanceof Error ? error.message : 'Unable to delete this record.'
    } finally {
        isDeleting.value = false
    }
}
function referenceRows(key) {
    if (['brands', 'statuses', 'priorities'].includes(key)) return store.records[key] || []
    if (key === 'employees' && activeRole.value !== 'administrator') {
        const identity = getRoleScope(store.records, activeRole.value).employee
        return identity ? [identity] : []
    }
    return scopedRecords(store.records, key, activeRole.value)
}
function choices(type) { const ref = type.split(':')[1]; if (options[ref]) return options[ref].map(v => ({ value: v, label: v })); const arr = referenceRows(ref); const idKey = modules.find(m => m.key === ref)?.fields[0][0]; return arr.map(r => { const label = r.BrandName || r.StatusName || r.LocationName || r.FirstName && `${r.FirstName} ${r.LastName}` || r.SupplierName || r.ItemName || r.SerialNumber || r.WorkOrder_ID || r.RoleType || r.PriorityLevel || r[idKey]; return { value: r[idKey], label: `${label} (#${r[idKey]})` } }) }
function display(field, value) { const map = { Brand_ID: 'brands', Status_ID: 'statuses', Location_ID: 'locations', Role_ID: 'roles', Supplier_ID: 'suppliers', Warehouse_ID: 'locations', Equipment_ID: 'equipment', Assigned_Employee_ID: 'employees', Priority_ID: 'priorities', Item_ID: 'inventory', Supervisor_ID: 'employees' }; const key = map[field]; if (!key || value == null || value === '') return value ?? '—'; const idKey = modules.find(m => m.key === key)?.fields[0][0]; const row = referenceRows(key).find(r => String(r[idKey]) === String(value)); if (!row) return key === 'employees' && activeRole.value !== 'administrator' ? 'Assigned employee' : value; return row.BrandName || row.StatusName || row.LocationName || row.FirstName && `${row.FirstName} ${row.LastName}` || row.SupplierName || row.ItemName || row.SerialNumber || row.WorkOrder_ID || row.RoleType || row.PriorityLevel || value }
function cellClass(field, value) { if (field === 'Status' || field === 'StatusName') return 'status-tag status-' + String(value).toLowerCase().replaceAll(' ', '-'); if (field === 'PriorityLevel') return 'priority-tag priority-' + String(value).toLowerCase(); if (field === 'QuantityInStock' && Number(value) <= Number(rows.value.find(r => r.QuantityInStock === value)?.ReorderLevel)) return 'cell-low'; return '' }
function exportCsv() { const fields = visibleFields.value; const escape = v => '"' + String(v ?? '').replaceAll('"', '""') + '"'; const csv = [fields.map(escape).join(','), ...filtered.value.map(r => fields.map(f => escape(r[f])).join(','))].join('\n'); const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' })); const a = document.createElement('a'); a.href = url; a.download = `mineops-${moduleDef.value.key}.csv`; a.click(); URL.revokeObjectURL(url) }
</script>
<template>
    <div class="page-heading module-heading" v-reveal>
        <div>
            <h1>{{ moduleDef.label }}<span class="heading-period">.</span></h1>
            <p class="page-subtitle">{{ moduleDef.description }}</p>
        </div>
        <div class="heading-actions"><button class="btn-secondary" @click="exportCsv">
                <Download :size="16" /> Export CSV
            </button><button v-if="canManage" class="btn-primary" @click="openAdd">
                <Plus :size="17" /> Add {{ moduleDef.singular }}
            </button></div>
    </div>
    <div class="module-summary-row">
        <div class="module-summary" v-reveal><span class="summary-icon summary-icon-green">
                <PackageOpen :size="18" />
            </span>
            <div><span>Total records</span><strong v-count-up="rows.length">{{ rows.length }}</strong></div>
        </div>
        <div class="module-summary" v-reveal><span class="summary-icon summary-icon-blue">
                <CheckCircle2 :size="18" />
            </span>
            <div><span>Matching records</span><strong v-count-up="filtered.length">{{ filtered.length }}</strong></div>
        </div>
        <div class="module-summary" v-reveal><span class="summary-icon summary-icon-amber">
                <SlidersHorizontal :size="18" />
            </span>
            <div><span>Current view</span><strong>{{ moduleDef.label }}</strong></div>
        </div>
    </div>
    <section class="panel records-panel" v-reveal>
        <div class="records-toolbar">
            <div class="records-title">
                <h2>{{ moduleDef.label }} records</h2><span class="record-count" v-count-up="filtered.length">{{ filtered.length }}</span>
            </div>
            <div class="toolbar-controls" :class="{ 'has-filter': ['statuses', 'workorders'].includes(moduleDef.key) }"><label class="table-search">
                    <Search :size="16" /><input v-model="query" placeholder="Search records..."
                        aria-label="Search records" /><button v-if="query" class="clear-search" @click="query = ''"
                        aria-label="Clear search">
                        <X :size="14" />
                    </button>
                </label><select v-if="['statuses', 'workorders'].includes(moduleDef.key)" v-model="statusFilter"
                    class="filter-select" aria-label="Filter by status">
                    <option>All</option>
                    <option v-if="moduleDef.key === 'statuses'">Operational</option>
                    <option v-if="moduleDef.key === 'statuses'">Under Maintenance</option>
                    <option v-if="moduleDef.key === 'statuses'">Decommissioned</option>
                    <option v-if="moduleDef.key === 'workorders'">Open</option>
                    <option v-if="moduleDef.key === 'workorders'">In Progress</option>
                    <option v-if="moduleDef.key === 'workorders'">Resolved</option>
                    <option v-if="moduleDef.key === 'workorders'">On Hold</option>
                </select>
                <div class="mobile-table-sort">
                    <select v-model="sortField" aria-label="Sort records by" @change="sortDirection = 'asc'; page = 1">
                        <option value="">Default order</option>
                        <option v-for="field in visibleFields" :key="field" :value="field">{{ fieldLabel(field) }}</option>
                    </select>
                    <button class="btn-secondary" type="button" :disabled="!sortField"
                        @click="sortDirection = sortDirection === 'asc' ? 'desc' : 'asc'; page = 1">
                        {{ sortDirection === 'asc' ? 'Ascending' : 'Descending' }}
                    </button>
                </div>
            </div>
        </div>
        <div class="table-wrap" role="region" :aria-label="`${moduleDef.label} records table`" tabindex="0">
            <table class="data-table records-table" :class="{ 'workorders-table': moduleDef.key === 'workorders' }" :aria-label="`${moduleDef.label} records`">
                <thead>
                    <tr>
                        <th v-for="field in visibleFields" :key="field" :aria-sort="ariaSort(field)">
                            <button class="table-sort" type="button" @click="toggleSort(field)">
                                {{ fieldLabel(field) }}<span class="sort-indicator" aria-hidden="true">{{ sortField === field ? sortDirection === 'asc' ? '↑' : '↓' : '↕' }}</span>
                            </button>
                        </th>
                        <th v-if="canManage || canDelete" class="actions-head">ACTIONS</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="row in paged" :key="rowKey(row)">
                        <td v-for="field in visibleFields" :key="field" :data-label="fieldLabel(field)"><span
                                v-if="moduleDef.key === 'employees' && field === 'FirstName'"
                                class="employee-cell"><span class="employee-avatar"
                                    :class="`employee-avatar-${employeeAvatarTone(row)}`" aria-hidden="true">{{ employeeInitials(row) }}</span>{{ display(field, row[field]) || '—' }}</span><span
                                v-else-if="field === 'Status' || field === 'StatusName' || field === 'PriorityLevel'"
                                class="status-tag"
                                :class="field === 'PriorityLevel' ? 'priority-tag priority-' + String(row[field]).toLowerCase() : 'status-' + String(row[field]).toLowerCase().replaceAll(' ', '-')"><i
                                    v-if="field !== 'PriorityLevel'"></i>{{ display(field, row[field]) }}</span><span
                                v-else-if="field === 'QuantityInStock'"
                                :class="Number(row[field]) <= Number(row.ReorderLevel) ? 'cell-low' : ''">{{ row[field] }}
                                <small v-if="Number(row[field]) <= Number(row.ReorderLevel)"
                                    class="low-stock-label">LOW</small></span><span
                                v-else-if="field === 'UnitCost'">₱{{ Number(row[field] || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}</span><span
                                v-else
                                :class="field === primaryKey ? 'primary-cell' : ''">{{ display(field, row[field]) || '—' }}</span>
                        </td>
                        <td v-if="canManage || canDelete" class="row-actions" data-label="Actions"><button v-if="canManage" class="row-action edit-action" @click="openEdit(row)"
                                :aria-label="'Edit record ' + row[primaryKey]" title="Edit">
                                <Pencil :size="15" />
                            </button><button v-if="canDelete" class="row-action delete-action" @click="confirmDelete(row)"
                                :aria-label="'Delete record ' + row[primaryKey]" title="Delete">
                                <Trash2 :size="15" />
                            </button></td>
                    </tr>
                </tbody>
            </table>
            <div v-if="!paged.length" class="empty-state">
                <div class="empty-icon">
                    <Search :size="22" />
                </div>
                <strong>{{ query || statusFilter !== 'All' ? 'No records found' : activeRole === 'administrator' ? 'No records yet' : 'No records in this role view' }}</strong><span>{{ query || statusFilter !== 'All' ? 'Try another search or clear the filters.' : activeRole === 'administrator' ? 'Records will appear here once they are added to this workspace.' : 'No records are assigned to this role for the current view.' }}</span><button
                    class="btn-secondary" @click="query = ''; statusFilter = 'All'">Clear filters</button>
            </div>
        </div>
        <div class="records-footer"><span>Showing
                <strong>{{ filtered.length ? ((page - 1) * pageSize + 1) : 0 }}–{{ Math.min(page * pageSize, filtered.length) }}</strong>
                of <strong>{{ filtered.length }}</strong> records</span>
            <div class="pagination" role="navigation" aria-label="Pagination">
                <button class="page-btn" :disabled="page <= 1" @click="page--"
                    aria-label="Previous page">
                    <ChevronLeft :size="16" />
                </button><button v-for="p in pageNumbers" :key="p" class="page-btn" :class="{ current: page === p }"
                    :aria-current="page === p ? 'page' : undefined" @click="page = p">{{ p }}</button><button class="page-btn" :disabled="page >= pages" @click="page++"
                    aria-label="Next page">
                    <ChevronRight :size="16" />
                </button>
            </div>
        </div>
    </section>
    <div v-if="modalOpen" class="modal-backdrop" @click.self="modalOpen = false">
        <section class="modal-card" role="dialog" aria-modal="true"
            :aria-label="(editingIndex < 0 ? 'Add ' : 'Edit ') + moduleDef.singular">
            <div class="modal-header">
                <div><span class="modal-eyebrow">{{ editingIndex < 0 ? 'NEW RECORD' : 'EDIT RECORD' }}</span>
                            <h2>{{ editingIndex < 0 ? 'Add' : 'Edit' }} {{ moduleDef.singular }}</h2>
                                    <p>Complete the fields below to {{ editingIndex < 0 ? 'create' : 'update' }} this
                                            record.</p>
                </div><button class="icon-btn" @click="modalOpen = false" aria-label="Close dialog">
                    <X :size="19" />
                </button>
            </div>
            <form @submit.prevent="save">
                <div class="form-grid">
                    <div v-for="([name, type]) in moduleDef.fields" :key="name" class="form-field"
                        :class="{ 'field-full': type === 'textarea' }"><label :for="'field-' + name">{{ name.replaceAll('_', '').replace(/([a-z])([A-Z])/g,'$1 $2')}} <span v-if="name !== primaryKey || editingIndex >= 0 || moduleDef.key === 'workorderparts'"
                                class="required-mark">*</span></label><select v-if="type.startsWith('select:')"
                            :id="'field-' + name" v-model="form[name]" :required="name !== primaryKey || moduleDef.key === 'workorderparts'"
                            :disabled="name === primaryKey && moduleDef.key !== 'workorderparts' || editingIndex >= 0 && (name === primaryKey || moduleDef.key === 'workorderparts' && ['WorkOrder_ID', 'Item_ID'].includes(name))">
                            <option value="">Select {{ name.replaceAll('_', ' ').toLowerCase() }}</option>
                            <option v-for="opt in choices(type)" :key="opt.value" :value="opt.value">{{ opt.label }}
                            </option>
                        </select><textarea v-else-if="type === 'textarea'" :id="'field-' + name" v-model="form[name]"
                            rows="3" required></textarea><input v-else :id="'field-' + name" v-model="form[name]"
                            :type="type === 'number' ? 'number' : type" :min="type === 'number' ? '0' : undefined"
                            :required="name !== primaryKey && name !== 'ResolvedAt'"
                            :disabled="name === primaryKey && moduleDef.key !== 'workorderparts' || editingIndex >= 0 && (name === primaryKey || moduleDef.key === 'workorderparts' && ['WorkOrder_ID', 'Item_ID'].includes(name))"
                            :placeholder="name === primaryKey && moduleDef.key !== 'workorderparts' ? 'Assigned automatically' : type === 'number' ? 'Enter number' : `Enter ${name.replaceAll('_', ' ').toLowerCase()}`" />
                    </div>
                </div>
                <div v-if="formError" class="form-error">
                    <AlertCircle :size="16" />{{ formError }}
                </div>
                <div class="modal-actions"><button type="button" class="btn-secondary" :disabled="isSaving"
                        @click="modalOpen = false">Cancel</button><button type="submit" class="btn-primary" :disabled="isSaving">
                        <CheckCircle2 :size="16" /> {{ isSaving ? 'Saving...' : editingIndex < 0 ? 'Create record' : 'Save changes' }}</button>
                </div>
            </form>
        </section>
    </div>
    <div v-if="deleteTarget" class="modal-backdrop" @click.self="cancelDelete">
        <section class="confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="record-delete-title">
            <div class="confirm-icon">
                <Trash2 :size="21" />
            </div>
            <h2 id="record-delete-title">Move this record to Recently Deleted?</h2>
            <p><strong>{{ recordName(deleteTarget) }}</strong> will be removed from active records and can be restored later.</p>
            <form @submit.prevent="remove">
                <div class="form-field removal-password-field">
                    <label for="record-delete-password">Confirm your password</label>
                    <input id="record-delete-password" v-model="deletePassword" type="password"
                        name="password" autocomplete="current-password" required :disabled="isDeleting" />
                </div>
                <div v-if="deleteError" class="form-error" role="alert"><AlertCircle :size="16" />{{ deleteError }}</div>
                <div class="modal-actions"><button class="btn-secondary" type="button" :disabled="isDeleting" @click="cancelDelete">Cancel</button><button
                        class="btn-danger" type="submit" :disabled="isDeleting">
                        <Trash2 :size="15" /> {{ isDeleting ? 'Verifying...' : 'Move to Recently Deleted' }}
                    </button></div>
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
