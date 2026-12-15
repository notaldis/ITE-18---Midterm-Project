<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useDataStore } from '../stores/data'
import { modules } from '../data/schema'
import { ArrowUpRight, ArrowRight, CircleAlert, Clock3, CheckCircle2, Wrench, Package, Truck, Plus, CalendarDays, Activity, MapPin, Users } from 'lucide-vue-next'
import { getLocalDisplayName, getLocalRole, getRoleLabel, getRoleScope, scopedRecords } from '../auth'
const store = useDataStore(), router = useRouter()
const role = computed(() => getLocalRole())
const roleLabel = computed(() => getRoleLabel(role.value))
const greetingName = computed(() => getLocalDisplayName() || roleLabel.value)
const roleScope = computed(() => getRoleScope(store.records, role.value))
const scopedEquipment = computed(() => scopedRecords(store.records, 'equipment', role.value))
const scopedOrders = computed(() => scopedRecords(store.records, 'workorders', role.value))
const scopedInventory = computed(() => scopedRecords(store.records, 'inventory', role.value))
const scopedParts = computed(() => scopedRecords(store.records, 'workorderparts', role.value))
const scopedLocations = computed(() => scopedRecords(store.records, 'locations', role.value))
const operationalCount = computed(() => scopedEquipment.value.filter((equipment) =>
    store.records.statuses.find((status) => Number(status.Status_ID) === Number(equipment.Status_ID))?.StatusName === 'Operational',
).length)
const equipmentStatusDistribution = computed(() => {
    const counts = { operational: 0, maintenance: 0, decommissioned: 0, other: 0 }
    scopedEquipment.value.forEach((equipment) => {
        const status = store.records.statuses.find(
            (item) => Number(item.Status_ID) === Number(equipment.Status_ID),
        )?.StatusName
        if (status === 'Operational') counts.operational += 1
        else if (status === 'Under Maintenance') counts.maintenance += 1
        else if (status === 'Decommissioned') counts.decommissioned += 1
        else counts.other += 1
    })
    return counts
})
const equipmentStatusSegments = computed(() => {
    const total = scopedEquipment.value.length
    const segments = [
        { label: 'Operational', value: equipmentStatusDistribution.value.operational, color: '#2f7d5a' },
        { label: 'Under maintenance', value: equipmentStatusDistribution.value.maintenance, color: '#d6a03e' },
        { label: 'Decommissioned', value: equipmentStatusDistribution.value.decommissioned, color: '#9ba8a1' },
        { label: 'Other', value: equipmentStatusDistribution.value.other, color: '#8fa9be' },
    ]
    return segments.map((segment) => ({
        ...segment,
        percent: total ? Math.round(segment.value / total * 100) : 0,
    }))
})
const equipmentPieStyle = computed(() => {
    const total = scopedEquipment.value.length
    if (!total) return { background: 'conic-gradient(#edf1ee 0 100%)' }
    let cursor = 0
    const stops = equipmentStatusSegments.value
        .filter((segment) => segment.value > 0)
        .map((segment) => {
            const start = cursor
            cursor += segment.value / total * 100
            return `${segment.color} ${start}% ${cursor}%`
        })
    return { background: `conic-gradient(${stops.join(', ')})` }
})
const activeOrderCount = computed(() => scopedOrders.value.filter((order) => order.Status !== 'Resolved').length)
const scopedLowStock = computed(() => scopedInventory.value.filter((item) =>
    Number(item.QuantityInStock) <= Number(item.ReorderLevel),
))
const recentOrders = computed(() => [...scopedOrders.value].sort((a, b) => b.WorkOrder_ID - a.WorkOrder_ID).slice(0, 4))
const recentStock = computed(() => scopedInventory.value
    .slice()
    .sort((a, b) => a.QuantityInStock - a.ReorderLevel - (b.QuantityInStock - b.ReorderLevel))
    .slice(0, 4))
const siteOverview = computed(() => scopedLocations.value.map((location) => {
    const equipment = scopedEquipment.value.filter((item) => Number(item.Location_ID) === Number(location.Location_ID))
    const available = equipment.filter((item) =>
        store.records.statuses.find((status) => Number(status.Status_ID) === Number(item.Status_ID))?.StatusName === 'Operational',
    ).length
    return { ...location, equipmentCount: equipment.length, available }
}))
const dashboardStats = computed(() => {
    if (role.value === 'administrator') {
        return [
            { label: 'Mining sites', value: store.records.locations.filter((location) => location.Type === 'Mining Site').length, unit: 'sites', hint: 'Organization-wide', note: 'Locations', icon: 'MapPin', tone: 'green', progress: 100 },
            { label: 'Registered employees', value: store.records.employees.length, unit: 'people', hint: 'Workforce directory', note: 'Employees', icon: 'Users', tone: 'blue', progress: 100 },
            { label: 'Total equipment', value: store.totalEquipment, unit: 'units', hint: `${store.operationalEquipment} operational`, note: 'Fleet overview', icon: 'Truck', tone: 'green', progress: store.operationalEquipment / Math.max(store.totalEquipment, 1) * 100 },
            { label: 'Active work orders', value: store.openOrders.length, unit: 'orders', hint: 'Requires follow-up', note: 'Maintenance', icon: 'Wrench', tone: 'amber', progress: store.openOrders.length / Math.max(store.records.workorders.length, 1) * 100 },
        ]
    }
    if (role.value === 'supervisor') {
        return [
            { label: 'Assigned sites', value: scopedLocations.value.length, unit: 'sites', hint: 'Your sample assignment', note: 'Site scope', icon: 'MapPin', tone: 'green', progress: 100 },
            { label: 'Site equipment', value: scopedEquipment.value.length, unit: 'units', hint: `${operationalCount.value} available`, note: 'Equipment', icon: 'Truck', tone: 'blue', progress: operationalCount.value / Math.max(scopedEquipment.value.length, 1) * 100 },
            { label: 'Active work orders', value: activeOrderCount.value, unit: 'orders', hint: 'Assigned-site queue', note: 'Maintenance', icon: 'Wrench', tone: 'amber', progress: activeOrderCount.value / Math.max(scopedOrders.value.length, 1) * 100 },
            { label: 'Unavailable equipment', value: scopedEquipment.value.length - operationalCount.value, unit: 'units', hint: 'Review equipment status', note: 'Daily operations', icon: 'Activity', tone: 'red', progress: (scopedEquipment.value.length - operationalCount.value) / Math.max(scopedEquipment.value.length, 1) * 100 },
        ]
    }
    return [
        { label: 'Assigned equipment', value: scopedEquipment.value.length, unit: 'units', hint: `${operationalCount.value} operational`, note: 'My equipment', icon: 'Truck', tone: 'green', progress: operationalCount.value / Math.max(scopedEquipment.value.length, 1) * 100 },
        { label: 'Assigned work orders', value: scopedOrders.value.length, unit: 'orders', hint: `${activeOrderCount.value} still active`, note: 'Repair queue', icon: 'Wrench', tone: 'amber', progress: activeOrderCount.value / Math.max(scopedOrders.value.length, 1) * 100 },
        { label: 'In progress', value: scopedOrders.value.filter((order) => order.Status === 'In Progress').length, unit: 'jobs', hint: 'Current repairs', note: 'Work status', icon: 'Activity', tone: 'blue', progress: 100 },
        { label: 'Parts on assigned jobs', value: scopedParts.value.length, unit: 'lines', hint: `${scopedInventory.value.length} related items`, note: 'Spare parts', icon: 'Package', tone: 'green', progress: 100 },
    ]
})
const roleSubtitle = computed(() => ({
    administrator: 'Organization-wide equipment, people, and maintenance overview.',
    supervisor: `Daily operations for ${siteOverview.value.map((site) => site.LocationName).join(', ') || 'your assigned sample sites'}.`,
    mechanic: 'Assigned equipment, repair work, and related spare parts.',
}[role.value]))
const currentDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date())
const hasRecords = computed(() => modules.some(({ key }) => store.records[key].length > 0))
const statIcons = { MapPin, Users, Truck, Wrench, Activity, Package }
const periods = [
    { key: 'daily', label: 'Daily' },
    { key: 'weekly', label: 'Weekly' },
    { key: 'monthly', label: 'Monthly' },
    { key: 'yearly', label: 'Yearly' },
]
const activePeriod = ref('weekly')
const activeFleetView = ref('utilization')
const currentYear = new Date().getFullYear()
const currentMonthIndex = new Date().getMonth()
const currentMonthLabel = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    year: 'numeric',
}).format(new Date())
const yearlyMonthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const yearlyUtilizationValues = [58, 61, 64, 62, 69, 72, 70, 75, 73, 79, 82, 78]
const utilizationSamples = {
    daily: {
        range: 'TODAY',
        description: 'Hourly equipment utilization · today',
        averageLabel: 'Today average',
        changeLabel: 'Change since 06:00',
        points: [
            { label: '06:00', value: 42 },
            { label: '09:00', value: 57 },
            { label: '12:00', value: 69 },
            { label: '15:00', value: 81 },
            { label: '18:00', value: 76 },
            { label: '21:00', value: 61 },
        ],
    },
    weekly: {
        range: '7 DAYS',
        description: 'Daily equipment utilization · past seven days',
        averageLabel: 'Weekly average',
        changeLabel: 'Change since Monday',
        points: [
            { label: 'Mon', value: 64 },
            { label: 'Tue', value: 68 },
            { label: 'Wed', value: 62 },
            { label: 'Thu', value: 74 },
            { label: 'Fri', value: 71 },
            { label: 'Sat', value: 82 },
            { label: 'Sun', value: 78 },
        ],
    },
    monthly: {
        range: currentMonthLabel.toUpperCase(),
        description: `Weekly equipment utilization · ${currentMonthLabel}`,
        averageLabel: 'Monthly average',
        changeLabel: 'Change since week 1',
        points: [
            { label: 'Week 1', value: 62 },
            { label: 'Week 2', value: 70 },
            { label: 'Week 3', value: 68 },
            { label: 'Week 4', value: 76 },
            { label: 'Week 5', value: 72 },
        ],
    },
    yearly: {
        range: String(currentYear),
        description: `Monthly equipment utilization · ${currentYear} year to date`,
        averageLabel: 'Year average',
        changeLabel: 'Change since January',
        points: yearlyMonthLabels
            .slice(0, currentMonthIndex + 1)
            .map((label, index) => ({
                label,
                value: yearlyUtilizationValues[index],
            })),
    },
}
const activeSeries = computed(() => utilizationSamples[activePeriod.value])
const activePeriodLabel = computed(
    () => periods.find((period) => period.key === activePeriod.value).label,
)
const chartTicks = [0, 20, 40, 60, 80, 100]
const chartPoints = computed(() => activeSeries.value.points.map((point, index) => ({
    ...point,
    x: 54 + index * (676 / Math.max(activeSeries.value.points.length - 1, 1)),
    y: 220 - point.value * 2,
})))
const chartLine = computed(() => chartPoints.value
    .map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`)
    .join(' '))
const chartArea = computed(() => {
    const points = chartPoints.value
    return `${chartLine.value} L ${points[points.length - 1].x} 220 L ${points[0].x} 220 Z`
})
const sampleAverage = computed(() => Math.round(
    activeSeries.value.points.reduce((sum, point) => sum + point.value, 0) / activeSeries.value.points.length,
))
const latestSample = computed(() => activeSeries.value.points[activeSeries.value.points.length - 1])
const sampleChange = computed(() => latestSample.value.value - activeSeries.value.points[0].value)
const chartMinimum = computed(() => Math.min(...activeSeries.value.points.map((point) => point.value)))
const chartMaximum = computed(() => Math.max(...activeSeries.value.points.map((point) => point.value)))
function equipmentName(id) { const e = store.records.equipment.find(x => x.Equipment_ID === Number(id)); return e ? e.SerialNumber : 'Equipment #' + id }
function employeeName(id) {
    if (role.value === 'supervisor' && Number(id) !== Number(roleScope.value.employee?.Employee_ID)) return 'Site crew'
    const e = store.records.employees.find(x => x.Employee_ID === Number(id))
    return e ? e.FirstName + ' ' + e.LastName : 'Unassigned'
}
function priority(id) { return store.records.priorities.find(x => x.Priority_ID === Number(id))?.PriorityLevel || 'Normal' }
</script>
<template>
    <div class="page-heading" v-reveal>
        <div>
            <div class="eyebrow"><span class="eyebrow-line"></span>{{ roleLabel }}</div>
            <h1>Hello, {{ greetingName }}<span class="heading-period">!</span></h1>
            <p class="page-subtitle">{{ roleSubtitle }}</p>
        </div>
        <div class="heading-actions">
            <div class="date-pill">
                <CalendarDays :size="16" /><span>{{ currentDate }}</span>
            </div><button class="btn-primary" @click="router.push('/workorders')">
                <Plus :size="17" /> New work order
            </button>
        </div>
    </div>
    <div class="alert-banner" v-if="role !== 'supervisor' && scopedLowStock.length" v-reveal>
        <div class="alert-icon">
            <CircleAlert :size="19" />
        </div>
        <div class="alert-copy"><strong>Inventory needs attention</strong><span><span v-count-up="scopedLowStock.length">{{ scopedLowStock.length }}</span> related items are at
                or below their reorder level. Review stock before the next shift.</span></div><button
            @click="router.push('/inventory')">Review inventory
            <ArrowRight :size="15" />
        </button>
    </div>
    <section v-if="!hasRecords" class="panel workspace-start" v-reveal>
        <div class="workspace-start-icon"><MapPin :size="20" /></div>
        <div class="workspace-start-copy">
            <h2>Set up your workspace</h2>
            <p>Add your organization’s reference records first. Your equipment, suppliers, stock, and maintenance data will appear here as you add them.</p>
            <div class="setup-links">
                <button class="text-action" @click="router.push('/statuses')">Equipment statuses <ArrowRight :size="14" /></button>
                <button class="text-action" @click="router.push('/roles')">Employee roles <ArrowRight :size="14" /></button>
                <button class="text-action" @click="router.push('/priorities')">Work order priorities <ArrowRight :size="14" /></button>
                <button class="text-action" @click="router.push('/brands')">Equipment brands <ArrowRight :size="14" /></button>
            </div>
        </div>
    </section>
    <div class="dashboard-overview">
    <Transition name="fleet-view" mode="out-in">
    <section v-if="activeFleetView === 'utilization'" class="panel utilization-panel" aria-labelledby="utilization-title" v-reveal>
        <div class="panel-header utilization-header">
            <div>
                <div class="utilization-title-row">
                    <h2 id="utilization-title">Fleet utilization trend</h2>
                    <span class="sample-badge">SAMPLE DATA</span>
                </div>
                <p>{{ activeSeries.description }}</p>
            </div>
            <div class="utilization-heading-actions">
                <button class="fleet-view-button" type="button" @click="activeFleetView = 'status'">
                    Fleet status <ArrowRight :size="14" />
                </button>
                <span class="sample-period">{{ activeSeries.range }}</span>
                <div class="period-selector" role="group" aria-label="Chart time period">
                    <button v-for="period in periods" :key="period.key" type="button" class="period-button"
                        :class="{ active: activePeriod === period.key }"
                        :aria-pressed="activePeriod === period.key"
                        @click="activePeriod = period.key">{{ period.label }}</button>
                </div>
            </div>
        </div>
        <div class="utilization-content">
            <div class="utilization-chart-wrap">
                <div class="chart-legend"><span class="chart-legend-dot"></span> Equipment utilization</div>
                <svg class="utilization-chart" viewBox="0 0 760 270" role="img"
                    :aria-label="`Sample fleet utilization chart: ${activeSeries.description}, ranging from ${chartMinimum}% to ${chartMaximum}%`">
                    <defs>
                        <linearGradient id="utilization-fill" x1="0" x2="0" y1="0" y2="1">
                            <stop offset="0%" stop-color="#88a4ad" stop-opacity=".35" />
                            <stop offset="100%" stop-color="#88a4ad" stop-opacity=".02" />
                        </linearGradient>
                    </defs>
                    <g v-for="tick in chartTicks" :key="tick">
                        <line x1="54" x2="730" :y1="220 - tick * 2" :y2="220 - tick * 2"
                            class="chart-grid-line" />
                        <text x="42" :y="224 - tick * 2" text-anchor="end" class="chart-axis-label">{{ tick }}%</text>
                    </g>
                    <path :key="`area-${activePeriod}`" :d="chartArea" class="chart-area" fill="url(#utilization-fill)" />
                    <path :key="`line-${activePeriod}`" :d="chartLine" pathLength="1" class="chart-trend-line" />
                    <g v-for="(point, index) in chartPoints" :key="`${activePeriod}-${point.label}`"
                        class="chart-point-group" :style="{ '--fleet-item-index': index }">
                        <circle :cx="point.x" :cy="point.y" r="5" class="chart-point">
                            <title>{{ point.label }}: {{ point.value }}% utilization (sample)</title>
                        </circle>
                        <text v-if="activePeriod !== 'yearly' || index % 2 === 0" :x="point.x" y="250"
                            text-anchor="middle" class="chart-axis-label">{{ point.label }}</text>
                    </g>
                </svg>
            </div>
            <aside class="utilization-summary" :aria-label="`${activePeriodLabel} sample chart summary`">
                <div class="utilization-metric">
                    <span>Latest sample · {{ latestSample.label }}</span>
                    <strong><span v-count-up="latestSample.value">{{ latestSample.value }}</span><small>%</small></strong>
                </div>
                <div class="utilization-metric">
                    <span>{{ activeSeries.averageLabel }}</span>
                    <strong><span v-count-up="sampleAverage">{{ sampleAverage }}</span><small>%</small></strong>
                </div>
                <div class="utilization-change">
                    <span>{{ activeSeries.changeLabel }}</span>
                    <strong>{{ sampleChange < 0 ? '-' : sampleChange > 0 ? '+' : '' }}<span v-count-up="Math.abs(sampleChange)">{{ Math.abs(sampleChange) }}</span> pts</strong>
                </div>
            </aside>
        </div>
        <p class="sample-disclaimer">Illustrative mock data only. Dashboard totals above use records saved in this workspace.</p>
    </section>
    <section v-else class="panel fleet-status-panel" aria-labelledby="fleet-status-title" v-reveal>
        <div class="panel-header">
            <div>
                <h2 id="fleet-status-title">Fleet status</h2>
                <p>Current equipment distribution from your workspace.</p>
            </div>
            <div class="fleet-status-actions">
                <button class="fleet-view-button" type="button" @click="activeFleetView = 'utilization'">
                    Fleet utilization <ArrowRight :size="14" />
                </button>
                <span class="fleet-status-total"><span v-count-up="scopedEquipment.length">{{ scopedEquipment.length }}</span> units</span>
            </div>
        </div>
        <div class="fleet-status-content">
            <div class="fleet-pie-wrap">
                <div class="fleet-pie" :style="equipmentPieStyle" role="img"
                    :aria-label="`Fleet status pie chart with ${scopedEquipment.length} units`">
                    <div class="fleet-pie-center">
                        <strong v-count-up="scopedEquipment.length">{{ scopedEquipment.length }}</strong>
                        <span>Total units</span>
                    </div>
                </div>
            </div>
            <div class="fleet-status-legend">
                <div v-for="(segment, index) in equipmentStatusSegments" :key="segment.label" class="fleet-status-item"
                    :style="{ '--fleet-item-index': index }">
                    <span class="fleet-status-dot" :style="{ background: segment.color }"></span>
                    <span class="fleet-status-label">{{ segment.label }}</span>
                    <strong v-count-up="segment.value">{{ segment.value }}</strong>
                    <small><span v-count-up="segment.percent">{{ segment.percent }}</span>%</small>
                </div>
            </div>
        </div>
    </section>
    </Transition>
    <div class="stats-grid">
        <article v-for="stat in dashboardStats" :key="stat.label" class="stat-card" v-reveal>
            <div class="stat-top"><span>{{ stat.label }}</span><span class="stat-icon" :class="stat.tone">
                    <component :is="statIcons[stat.icon]" :size="19" />
                </span></div>
            <div class="stat-value"><span v-count-up="stat.value">{{ stat.value.toLocaleString() }}</span><span class="stat-unit">{{ stat.unit }}</span></div>
            <div class="stat-bottom"><span :class="stat.tone === 'amber' ? 'stat-warning' : stat.tone === 'red' ? 'stat-danger' : 'stat-positive'">
                    <Activity :size="14" /> {{ stat.hint }}
                </span><span class="stat-note">{{ stat.note }}</span></div>
            <div class="stat-bar" :class="{ 'amber-bar': stat.tone === 'amber', 'red-bar': stat.tone === 'red' }">
                <i :style="{ width: Math.max(0, Math.min(stat.progress, 100)) + '%' }"></i>
            </div>
        </article>
    </div>
    </div>
    <div class="dashboard-grid">
        <section class="panel orders-panel" v-reveal>
            <div class="panel-header">
                <div>
                    <h2>{{ role === 'mechanic' ? 'My repair work orders' : role === 'supervisor' ? 'Assigned-site work orders' : 'Maintenance work orders' }}</h2>
                    <p>{{ role === 'mechanic' ? 'Progress on repair jobs assigned to your profile.' : role === 'supervisor' ? 'Open maintenance activity for your assigned sites.' : 'Track active repairs and scheduled service.' }}</p>
                </div><button class="text-action" @click="router.push('/workorders')">View all
                    <ArrowUpRight :size="15" />
                </button>
            </div>
            <div class="table-wrap" role="region" aria-label="Recent work orders table; scroll horizontally to see all columns" tabindex="0">
                <table class="data-table dashboard-table" aria-label="Recent work orders">
                    <thead>
                        <tr>
                            <th>WORK ORDER</th>
                            <th>EQUIPMENT</th>
                            <th>ASSIGNED TO</th>
                            <th>PRIORITY</th>
                            <th>STATUS</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="w in recentOrders" :key="w.WorkOrder_ID">
                            <td data-label="Work order"><div class="table-cell-content"><strong class="order-id">#WO-{{ w.WorkOrder_ID }}</strong><span
                                    class="cell-sub">{{ w.CreatedAt }}</span></div></td>
                            <td data-label="Equipment"><div class="table-cell-content"><strong>{{ equipmentName(w.Equipment_ID) }}</strong><span
                                    class="cell-sub">{{ w.IssueDescription }}</span></div></td>
                            <td data-label="Assigned to">{{ employeeName(w.Assigned_Employee_ID) }}</td>
                            <td data-label="Priority"><span class="priority-tag"
                                    :class="'priority-' + priority(w.Priority_ID).toLowerCase()">{{ priority(w.Priority_ID) }}</span>
                            </td>
                            <td data-label="Status"><span class="status-tag"
                                    :class="'status-' + w.Status.toLowerCase().replace(' ', '-')"><i></i>{{ w.Status }}</span>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <div v-if="!recentOrders.length" class="empty-state">No work orders yet.</div>
            <div class="panel-footer"><span>Showing <span v-count-up="recentOrders.length">{{ recentOrders.length }}</span> recent records</span><button
                    class="text-action" @click="router.push('/workorders')">Open maintenance
                    <ArrowRight :size="14" />
                </button></div>
        </section>
        <section v-if="role !== 'supervisor'" class="panel stock-panel" v-reveal>
            <div class="panel-header">
                <div>
                    <h2>{{ role === 'mechanic' ? 'Parts for assigned repairs' : 'Stock watch' }}</h2>
                    <p>{{ role === 'mechanic' ? 'Related spare parts and current stock.' : 'Items approaching reorder level.' }}</p>
                </div><button class="icon-action" @click="router.push('/inventory')">
                    <ArrowUpRight :size="17" />
                </button>
            </div>
            <div class="stock-list">
                <div v-for="item in recentStock"
                    :key="item.Item_ID" class="stock-row">
                    <div class="stock-item-icon">
                        <Package :size="18" />
                    </div>
                    <div class="stock-item-info">
                        <strong>{{ item.ItemName }}</strong><span>{{ item.Stock_Keeping_Unit }}</span>
                        <div class="stock-progress"><i
                                :class="Number(item.QuantityInStock) <= Number(item.ReorderLevel) ? 'progress-low' : ''"
                                :style="{ width: Math.min(item.QuantityInStock / Math.max(item.ReorderLevel * 2, 1) * 100, 100) + '%' }"></i>
                        </div>
                    </div>
                    <div class="stock-quantity"><strong v-count-up="item.QuantityInStock"
                            :class="Number(item.QuantityInStock) <= Number(item.ReorderLevel) ? 'quantity-low' : ''">{{ item.QuantityInStock }}</strong><span>in
                            stock</span></div>
                </div>
            </div><div v-if="!recentStock.length" class="empty-state">No parts are linked to these repairs.</div>
            <button class="stock-cta" @click="router.push('/inventory')">{{ role === 'mechanic' ? 'View related parts' : 'Manage inventory' }}
                <ArrowRight :size="15" />
            </button>
        </section>
        <section v-else class="panel stock-panel" v-reveal>
            <div class="panel-header">
                <div>
                    <h2>Assigned sites</h2>
                    <p>Equipment availability at your assigned sites.</p>
                </div>
                <button class="icon-action" @click="router.push('/locations')" aria-label="View assigned sites">
                    <ArrowUpRight :size="17" />
                </button>
            </div>
            <div class="stock-list">
                <div v-for="site in siteOverview" :key="site.Location_ID" class="stock-row">
                    <div class="stock-item-icon"><MapPin :size="18" /></div>
                    <div class="stock-item-info">
                        <strong>{{ site.LocationName }}</strong><span>{{ site.Type }}</span>
                    </div>
                    <div class="stock-quantity">                    <strong><span v-count-up="site.available">{{ site.available }}</span>/<span v-count-up="site.equipmentCount">{{ site.equipmentCount }}</span></strong><span>available</span></div>
                </div>
            </div>
            <div v-if="!siteOverview.length" class="empty-state">No sites are assigned to this sample supervisor.</div>
        </section>
    </div>
</template>
