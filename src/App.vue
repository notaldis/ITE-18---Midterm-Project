<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { LayoutDashboard, Truck, Activity, BadgeCheck, MapPin, Users, ShieldCheck, Package, ClipboardList, Flag, Wrench, Menu, Search, X, AlertCircle, LogOut, Trash2, UserRound, Settings, UserPlus } from 'lucide-vue-next'
import { modules } from './data/schema'
import { useDataStore } from './stores/data'
import { canAccessModule, canDeleteRecords, getLocalDisplayName, getLocalRole, getLocalShortRole, getLocalUser, leaveWorkspace, scopedRecords } from './auth'
const route = useRoute(), router = useRouter(), store = useDataStore(), mobileOpen = ref(false), globalSearch = ref('')
const accountMenuOpen = ref(false)
const accountMenuElement = ref(null)
const searchElement = ref(null)
const searchOpen = ref(false)
const searchIndex = ref(-1)
const icons = { LayoutDashboard, Truck, Activity, BadgeCheck, MapPin, Users, ShieldCheck, Package, ClipboardList, Flag, Wrench }
const activeModule = computed(() => modules.find(m => m.key === route.params.module))
const title = computed(() => activeModule.value?.label || route.meta.title || 'Overview')
const userEmail = ref(getLocalUser())
const displayName = ref('')
const accountStorageError = ref('')
const activeRole = ref(getLocalRole())
const shortRoleLabel = computed(() => getLocalShortRole(activeRole.value))
const visibleModules = computed(() => modules.filter(m => canAccessModule(m.key, activeRole.value)))
const searchSuggestions = computed(() => {
  const query = globalSearch.value.trim().toLowerCase()
  if (!query) return visibleModules.value.slice(0, 6)
  return visibleModules.value
    .filter(m => m.label.toLowerCase().includes(query) || m.key.includes(query))
    .slice(0, 6)
})
const searchListLabel = computed(() => globalSearch.value.trim() ? 'Suggestions' : 'Recommended modules')
const visibleLowStockCount = computed(() => scopedRecords(store.records, 'inventory', activeRole.value)
  .filter(item => Number(item.QuantityInStock) <= Number(item.ReorderLevel)).length)
const userInitials = computed(() => (displayName.value || userEmail.value.split('@')[0]).trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'MW')
document.documentElement.classList.remove('theme-dark')
function refreshLocalProfile() {
  userEmail.value = getLocalUser()
  try {
    displayName.value = getLocalDisplayName()
    accountStorageError.value = ''
  } catch (error) {
    displayName.value = ''
    accountStorageError.value = error instanceof Error ? error.message : 'Unable to load local account details.'
  }
  activeRole.value = getLocalRole()
}
refreshLocalProfile()
function closeAccountMenuOutside(event) {
  if (accountMenuElement.value && !accountMenuElement.value.contains(event.target)) {
    accountMenuOpen.value = false
  }
}
function closeSearchOutside(event) {
  if (searchElement.value && !searchElement.value.contains(event.target)) {
    searchOpen.value = false
  }
}
onMounted(() => {
  window.addEventListener('mineops-profile-updated', refreshLocalProfile)
  document.addEventListener('pointerdown', closeAccountMenuOutside)
  document.addEventListener('pointerdown', closeSearchOutside)
})
onUnmounted(() => {
  window.removeEventListener('mineops-profile-updated', refreshLocalProfile)
  document.removeEventListener('pointerdown', closeAccountMenuOutside)
  document.removeEventListener('pointerdown', closeSearchOutside)
})
watch(() => store.toast, v => { if (v) setTimeout(() => store.clearToast(), 2600) })
watch(() => route.path, path => {
  if (path !== '/login') {
    refreshLocalProfile()
  }
})
function navigate(path) { router.push(path); mobileOpen.value = false; accountMenuOpen.value = false }
async function navigateFromSidebar(path, event) {
  const target = event?.currentTarget
  if (target) {
    target.classList.add('nav-item-clicked')
    window.setTimeout(() => target.classList.remove('nav-item-clicked'), 280)
  }
  await router.push(path)
  mobileOpen.value = false
  accountMenuOpen.value = false
}
function searchWorkspace() {
  const match = searchSuggestions.value[searchIndex.value >= 0
    ? searchIndex.value
    : 0]
  if (match) {
    globalSearch.value = ''
    searchOpen.value = false
    navigate('/' + match.key)
  }
}
function handleSearchKeydown(event) {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    searchOpen.value = true
    searchIndex.value = Math.min(
      searchIndex.value + 1,
      searchSuggestions.value.length - 1,
    )
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    searchIndex.value = Math.max(searchIndex.value - 1, -1)
  } else if (event.key === 'Escape') {
    searchOpen.value = false
  } else if (event.key === 'Enter') {
    searchWorkspace()
  }
}
function selectSuggestion(module) {
  globalSearch.value = ''
  searchOpen.value = false
  navigate('/' + module.key)
}
function logout() {
  accountMenuOpen.value = false
  leaveWorkspace()
  userEmail.value = ''
  router.replace('/login')
}
function addAccount() {
  accountMenuOpen.value = false
  leaveWorkspace()
  userEmail.value = ''
  router.replace({ name: 'login', query: { mode: 'signup' } })
}
</script>
<template>
  <Transition name="shell" mode="out-in">
    <RouterView v-if="route.path === '/login' || route.path === '/welcome'" :key="route.fullPath" />
    <div v-else class="app-shell">
    <aside class="sidebar" :class="{ 'sidebar-open': mobileOpen }">
      <div class="brand">
        <div class="brand-mark">
          <img class="brand-image" src="/mineops-miner-logo.png" alt="" />
        </div>
        <div>
          <div class="brand-name">MINE<span>OPS</span></div>
          <div class="brand-caption">ASSET MANAGEMENT</div>
        </div><button class="icon-btn close-mobile" @click="mobileOpen = false">
          <X :size="18" />
        </button>
      </div>
      <div class="nav-label">WORKSPACE</div>
      <nav class="nav-list"><button class="nav-item" :class="{ active: route.path === '/dashboard' }"
          @click="navigateFromSidebar('/dashboard', $event)">
          <LayoutDashboard :size="18" /><span>Overview</span>
        </button>
        <div class="nav-label nav-label-spaced">ASSET MANAGEMENT</div>
        <button v-for="m in visibleModules" :key="m.key" class="nav-item" :class="{ active: route.params.module === m.key }"
          @click="navigateFromSidebar('/' + m.key, $event)">
          <component :is="icons[m.icon]" :size="18" /><span>{{ m.label }}</span><span
            v-if="m.key === 'inventory' && visibleLowStockCount" v-count-up="visibleLowStockCount" class="nav-count">{{ visibleLowStockCount }}</span>
        </button>
        <div class="nav-label nav-label-spaced">WORKSPACE</div>
        <button v-if="canDeleteRecords(activeRole)" class="nav-item" :class="{ active: route.path === '/recently-deleted' }"
          @click="navigateFromSidebar('/recently-deleted', $event)">
          <Trash2 :size="18" /><span>Recently Deleted</span><span
            v-if="store.deletedRecords.length" v-count-up="store.deletedRecords.length" class="nav-count">{{ store.deletedRecords.length }}</span>
        </button>
        <button class="nav-item" :class="{ active: route.path === '/profile' }"
          @click="navigateFromSidebar('/profile', $event)">
          <UserRound :size="18" /><span>Profile</span>
        </button>
        <button v-if="activeRole === 'administrator'" class="nav-item" :class="{ active: route.path === '/administration' }"
          @click="navigateFromSidebar('/administration', $event)">
          <ShieldCheck :size="18" /><span>Administration</span>
        </button>
      </nav>
      <div class="sidebar-bottom">
        <button class="profile profile-link" @click="navigate('/profile')">
          <div class="profile-avatar">
            <img v-if="store.profilePhoto" class="profile-image" :src="store.profilePhoto" alt="" />
            <span v-else>{{ userInitials }}</span>
          </div>
          <div class="profile-copy"><strong>{{ displayName || userEmail || 'MineOps' }}</strong><span>{{ shortRoleLabel }} view</span></div>
        </button>
      </div>
    </aside>
    <div v-if="mobileOpen" class="scrim" @click="mobileOpen = false"></div>
    <main class="main-area">
      <header class="topbar">
        <div class="topbar-left"><button class="icon-btn menu-btn" @click="mobileOpen = true">
            <Menu :size="21" />
          </button>
          <div class="breadcrumbs"><span>MineOps</span><span class="crumb-slash">/</span><strong>{{ title }}</strong>
          </div>
        </div>
        <div class="topbar-actions">
          <div ref="searchElement" class="global-search-wrap">
            <div class="global-search">
              <Search :size="17" /><input v-model="globalSearch" placeholder="Search modules..."
                autocomplete="off" aria-label="Search modules" aria-autocomplete="list"
                :aria-expanded="searchOpen && searchSuggestions.length > 0"
                @focus="searchOpen = true"
                @input="searchOpen = true; searchIndex = -1"
                @keydown="handleSearchKeydown" /><kbd>↵</kbd>
            </div>
            <div v-if="searchOpen && searchSuggestions.length" class="search-suggestions" role="listbox">
              <div class="search-suggestions-label">{{ searchListLabel }}</div>
              <button v-for="(module, index) in searchSuggestions" :key="module.key"
                type="button" role="option" :aria-selected="searchIndex === index"
                :class="{ selected: searchIndex === index }" @mouseenter="searchIndex = index"
                @click="selectSuggestion(module)">
                <component :is="icons[module.icon]" :size="16" />
                <span><strong>{{ module.label }}</strong><small>{{ module.key }}</small></span>
              </button>
            </div>
          </div>
          <div class="topbar-divider"></div>
          <div ref="accountMenuElement" class="account-menu" @keydown.esc="accountMenuOpen = false">
            <button
              class="user-chip"
              type="button"
              aria-label="Open account menu"
              aria-haspopup="true"
              :aria-expanded="accountMenuOpen"
              @click="accountMenuOpen = !accountMenuOpen"
            >
              <div class="profile-avatar small">
                <img v-if="store.profilePhoto" class="profile-image" :src="store.profilePhoto" alt="" />
                <span v-else>{{ userInitials }}</span>
              </div>
              <div class="user-chip-copy"><strong>{{ displayName || userEmail || 'My workspace' }}</strong><span>{{ shortRoleLabel }} view</span></div>
            </button>
            <section v-if="accountMenuOpen" class="account-menu-popover" aria-label="Account options">
              <div class="account-menu-identity">
                <div class="profile-avatar menu-avatar">
                  <img v-if="store.profilePhoto" class="profile-image" :src="store.profilePhoto" alt="" />
                  <span v-else>{{ userInitials }}</span>
                </div>
                <div class="account-menu-user">
                  <strong>{{ displayName || userEmail || 'My workspace' }}</strong>
                  <span>{{ userEmail }}</span>
                </div>
                <span class="account-menu-role">{{ shortRoleLabel }}</span>
              </div>
              <button v-if="canDeleteRecords(activeRole)" class="account-menu-item" type="button" @click="navigate('/recently-deleted')">
                <Activity :size="17" /><span>Activity</span>
              </button>
              <button class="account-menu-item" type="button" @click="navigate('/profile')">
                <Settings :size="17" /><span>Settings</span>
              </button>
              <div class="account-menu-separator"></div>
              <button class="account-menu-item" type="button" @click="addAccount">
                <UserPlus :size="17" /><span>Add account</span>
              </button>
              <button class="account-menu-item account-menu-logout" type="button" @click="logout">
                <LogOut :size="17" /><span>Log out</span>
              </button>
              <div class="account-menu-footer">MineOps · Local workspace</div>
            </section>
          </div>
        </div>
      </header>
      <div class="page-content">
        <div v-if="store.storageError" class="data-note" role="alert">
          <AlertCircle :size="16" /><span><strong>Saved records could not be loaded:</strong> {{ store.storageError }}</span>
        </div>
        <div v-if="accountStorageError" class="data-note" role="alert">
          <AlertCircle :size="16" /><span><strong>Local account details could not be loaded:</strong> {{ accountStorageError }}</span>
        </div>
        <Transition name="page">
          <RouterView :key="route.fullPath" />
        </Transition>
      </div>
      <footer class="footer"><span>© 2026 MineOps · Mining Equipment &amp; Inventory Tracker</span><span>Saved on this device</span></footer>
    </main>
    <Transition name="toast">
      <div v-if="store.toast" class="toast-message" role="status" aria-live="polite">
        <span class="toast-check">✓</span>{{ store.toast }}
      </div>
    </Transition>
    </div>
  </Transition>
</template>
