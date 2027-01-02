<!-- 管理后台入口页面：聚合顶栏、侧边导航、各管理分区组件、确认弹窗与轻提示。 -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import '../styles/index.css'
import '../styles/admin.css'
import brandLogo from '../assets/brand-logo.png'
import AdminActionDialog from './admin/AdminActionDialog.vue'
import AdminApplications from './admin/AdminApplications.vue'
import AdminDashboard from './admin/AdminDashboard.vue'
import AdminInvoices from './admin/AdminInvoices.vue'
import AdminLedger from './admin/AdminLedger.vue'
import AdminLogs from './admin/AdminLogs.vue'
import AdminRecharges from './admin/AdminRecharges.vue'
import AdminUsers from './admin/AdminUsers.vue'
import { icon, navItems, sectionMetaMap } from './admin/data'
import type { CurrentAdminPayload, SectionId } from './admin/types'
import { useAdmin } from './admin/useAdmin'

const router = useRouter()
const route = useRoute()
const {
  accountName,
  section,
  sidebarOpen,
  loading,
  loadError,
  pendingApplications,
  pendingInvoices,
  toastMessage,
  toastVisible,
  go,
  load,
  clearAdminToast,
  applyCurrentAdmin,
} = useAdmin()

const sectionMeta = computed(() => sectionMetaMap[section.value] ?? sectionMetaMap.dashboard)

// 地址是分区的唯一来源：刷新页面、前进后退或粘贴子路径都能落到对应侧边栏。
watch(
  () => route.meta.adminSection,
  (value) => {
    section.value = typeof value === 'string' ? (value as SectionId) : 'dashboard'
  },
  { immediate: true },
)

async function loadCurrentAdmin() {
  try {
    const response = await fetch('/api/admin/me', { credentials: 'same-origin' })
    if (response.status === 401 || response.status === 403) {
      void router.replace('/admin/login')
      return
    }
    if (!response.ok) return
    const payload = (await response.json()) as CurrentAdminPayload
    if (!payload.admin) {
      void router.replace('/admin/login')
      return
    }
    applyCurrentAdmin(payload)
    // 确认管理员身份后再读取真实数据
    await load()
  } catch {
    // 网络异常时由 load() 的错误提示展示，页面保持空列表而不是回退演示数据
  }
}

async function logout() {
  try {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' })
  } catch {
    // 网络异常也直接回到管理员登录页，避免停留在已失效的后台
  }
  await router.replace('/admin/login')
}

onMounted(() => {
  void loadCurrentAdmin()
})

onBeforeUnmount(() => {
  clearAdminToast()
})
</script>

<template>
  <div class="admin-shell">
    <!-- 顶栏：与工作台保持同一套票夹品牌和账号胶囊 -->
    <header class="ad-topbar">
      <button class="ad-menu-btn" type="button" aria-label="切换管理菜单" @click="sidebarOpen = !sidebarOpen" v-html="icon('menu')"></button>
      <a class="ad-brand" href="/admin" aria-label="票夹管理后台">
        <img class="ad-brand-logo" :src="brandLogo" alt="票夹">
        <span class="ad-brand-divider" aria-hidden="true"></span>
        <span class="ad-brand-tag">管理后台</span>
      </a>
      <div class="ad-top-actions">
        <div class="ad-account" aria-label="当前管理员">
          <span class="ad-avatar">{{ accountName.slice(0, 1) }}</span>
          <span class="ad-account-name">{{ accountName }}<small>管理员</small></span>
        </div>
        <button class="ad-logout" type="button" @click="logout">退出登录</button>
      </div>
    </header>

    <!-- 左侧管理菜单 -->
    <aside class="ad-sidebar" :class="{ open: sidebarOpen }" aria-label="管理后台导航">
      <div class="ad-side-label">管理菜单</div>
      <nav class="ad-nav">
        <button
          v-for="item in navItems"
          :key="item.id"
          type="button"
          class="ad-nav-item"
          :class="{ active: section === item.id }"
          :data-nav="item.id"
          :aria-current="section === item.id ? 'page' : undefined"
          @click="go(item.id)"
        >
          <span class="ad-nav-icon" v-html="icon(item.icon)"></span>
          <span>{{ item.label }}</span>
          <span v-if="item.id === 'applications' && pendingApplications.length" class="ad-nav-count is-alert">{{ pendingApplications.length }}</span>
          <span v-else-if="item.id === 'invoices' && pendingInvoices.length" class="ad-nav-count">{{ pendingInvoices.length }}</span>
        </button>
      </nav>
      <div class="ad-side-foot">
        <p>票夹 · 本地管理后台</p>
      </div>
    </aside>
    <div v-if="sidebarOpen" class="ad-side-mask" @click="sidebarOpen = false"></div>

    <!-- 主面板 -->
    <main class="ad-main">
      <div class="ad-head">
        <div>
          <h1>{{ sectionMeta.title }}</h1>
          <p>{{ sectionMeta.desc }}</p>
        </div>
      </div>

      <div v-if="loadError" class="ad-error-banner" role="alert">
        <span>{{ loadError }}</span>
        <button type="button" class="ad-btn is-sm" @click="load()">重新加载</button>
      </div>

      <div v-if="loading" class="ad-loading" role="status">正在加载管理数据…</div>

      <template v-else>
        <AdminDashboard v-if="section === 'dashboard'" />
        <AdminApplications v-else-if="section === 'applications'" />
        <AdminUsers v-else-if="section === 'users'" />
        <AdminInvoices v-else-if="section === 'invoices'" />
        <AdminRecharges v-else-if="section === 'recharges'" />
        <AdminLedger v-else-if="section === 'ledger'" />
        <AdminLogs v-else />
      </template>
    </main>

    <AdminActionDialog />

    <div class="ad-toast" :class="{ show: toastVisible }" role="status" aria-live="polite">{{ toastMessage }}</div>
  </div>
</template>