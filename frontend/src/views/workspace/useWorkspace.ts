// 工作台状态模块：负责当前用户、发票与文件夹加载、导航作用域、弹窗引用、文件夹操作和全局事件监听。
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch, type InjectionKey } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { invoiceApi, type Folder, type InvoiceCategory, type UserInvoice } from '@/api/invoices'
import { folderIcons } from '@/utils/workspaceIcons'
import InvoiceLibrary from '../InvoiceLibrary.vue'
import SharedInvoices from '../SharedInvoices.vue'
import UploadDialog from '../UploadDialog.vue'
import ReimburseView from '../ReimburseView.vue'

import type { FolderDialogState, WorkspacePageId, WorkspaceScope } from './types'
export function useWorkspace() {
const route = useRoute()
const router = useRouter()
const library = ref<InstanceType<typeof InvoiceLibrary>>()
const uploadDialog = ref<InstanceType<typeof UploadDialog>>()
const reimburse = ref<InstanceType<typeof ReimburseView>>()
const shared = ref<InstanceType<typeof SharedInvoices>>()
const shareRows = ref<UserInvoice[]>()
const categories = ref<InvoiceCategory[]>([])
const categoryError = ref('')
const personalTab = ref<'import' | 'categories' | 'security'>('import')
// 当前登录用户信息，由 /api/auth/me 返回；未加载完成时为 null
const me = ref<{
  id: number | null
  username: string
  user?: { display_name?: string; account_status?: string }
} | null>(null)

// 工作台状态由 Vue 响应式状态统一管理，不再依赖旧版普通 JavaScript 交互脚本。
const invoices = ref<UserInvoice[]>([])
const folders = ref<Folder[]>([])
const selected = ref<Set<string>>(new Set())
const activeScope = ref<WorkspaceScope>('all')
const activeFolder = ref('')
const loadError = ref('')
const sidebarOpen = ref(false)
const addMenuOpen = ref(false)
const toastMessage = ref('')
const toastVisible = ref(false)
const folderDialog = ref<{
  open: boolean
  mode: 'form' | 'settings'
  folder: Folder | null
}>({ open: false, mode: 'form', folder: null })

let toastTimer: ReturnType<typeof setTimeout> | undefined
let loadVersion = 0

const currentPage = computed(() =>
  typeof route.meta.page === 'string' ? route.meta.page : 'all_invoice',
)
const isWorkspacePage = computed(() =>
  currentPage.value === 'all_invoice' || currentPage.value === 'unlinked' || currentPage.value === 'linked',
)
const selectedIds = computed(() => [...selected.value])
const linkedInvoices = computed(() => invoices.value.filter((invoice) => invoice.status === 'linked'))
const allCount = computed(() => invoices.value.length)
const unlinkedCount = computed(() => invoices.value.length - linkedInvoices.value.length)
const linkedCount = computed(() => linkedInvoices.value.length)
const claimCount = computed(
  () => new Set(linkedInvoices.value.map((invoice) => invoice.claimId).filter(Boolean)).size,
)

function showToast(message: string) {
  if (!message) return
  toastMessage.value = message
  toastVisible.value = true
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastVisible.value = false
  }, 2500)
}

async function loadCurrentUser() {
  // 同源请求会带上会话 Cookie，后端据此判断当前登录人
  const response = await fetch('/api/auth/me', { credentials: 'same-origin' })
  if (response.status === 401) {
    // 未登录或会话已过期：回到登录页
    void router.replace('/')
    return
  }
  if (response.ok) me.value = await response.json()
}

async function loadCategories() {
  try {
    categories.value = (await invoiceApi.categories()).categories
    categoryError.value = ''
  } catch (error) {
    categoryError.value = (error as Error).message
  }
}

async function loadUserInvoices() {
  const version = ++loadVersion
  try {
    const result = await invoiceApi.list({ context: '1' })
    if (version !== loadVersion) return
    invoices.value = result.invoices ?? []
    folders.value = result.folders ?? []
    loadError.value = ''
  } catch (error) {
    if (version === loadVersion) loadError.value = (error as Error).message || '无法加载个人发票'
  }
}

function syncLibrary() {
  library.value?.sync({
    invoices: invoices.value,
    folders: folders.value,
    activeScope: activeScope.value,
    activeFolder: activeFolder.value,
    error: loadError.value,
    upload: openUploadDialog,
    refresh: loadUserInvoices,
    toast: showToast,
    select: (ids: string[]) => {
      selected.value = new Set(ids)
    },
    claim: () => {
      void openClaimCreateModal()
    },
  })
}

watch([invoices, folders, activeScope, activeFolder, loadError], syncLibrary, { flush: 'post' })

function toggleNav() {
  sidebarOpen.value = !sidebarOpen.value
}

function closeSidebar() {
  sidebarOpen.value = false
}

function pagePath(page: WorkspacePageId) {
  return page === 'all_invoice' ? '/index/all' : `/index/${page}`
}

function setScope(scope: WorkspaceScope, folderId = '') {
  activeScope.value = scope
  activeFolder.value = folderId
  selected.value = new Set()
}

function applyPageState(page: string) {
  if (page === 'unlinked' || page === 'linked') {
    if (activeScope.value !== page || activeFolder.value) setScope(page)
  } else if (
    page === 'all_invoice' &&
    activeScope.value !== 'all' &&
    activeScope.value !== 'folder'
  ) {
    setScope('all')
  }
}

watch(
  currentPage,
  async (page) => {
    applyPageState(page)
    if (page === 'projectShare') {
      await nextTick()
      document.dispatchEvent(new Event('shared-invoices:open'))
    }
  },
  { immediate: true },
)

async function navigateToPage(page: WorkspacePageId = 'all_invoice') {
  const path = pagePath(page)
  if (route.path === path) {
    applyPageState(page)
    return
  }
  await router.push(path)
}

function handlePageLink(page: WorkspacePageId) {
  closeSidebar()
  addMenuOpen.value = false
  void navigateToPage(page)
}

async function handleScopeClick(scope: WorkspaceScope, folderId = '') {
  closeSidebar()
  addMenuOpen.value = false
  if (scope === 'unlinked' || scope === 'linked') {
    await navigateToPage(scope)
    return
  }
  await navigateToPage('all_invoice')
  setScope(scope, folderId)
}

function openPersonal(tab: 'import' | 'categories' | 'security') {
  personalTab.value = tab
  if (currentPage.value !== 'personal') void router.push('/index/personal')
  if (categoryError.value) void loadCategories()
  closeSidebar()
}

function published(ids: string[]) {
  shareRows.value = undefined
  library.value?.changed(`已共享 ${ids.length} 张发票`)
  if (currentPage.value === 'projectShare') shared.value?.showPublished(ids[0])
}

function openUploadDialog() {
  closeSidebar()
  addMenuOpen.value = false
  uploadDialog.value?.open()
}

function handleAddAction(action: string) {
  addMenuOpen.value = false
  closeSidebar()
  if (action === 'upload') {
    uploadDialog.value?.open()
  } else {
    showToast('此原型只演示上传入口，不连接微信或手机')
  }
}

function onInvoiceSaved(invoice: UserInvoice) {
  if (!invoice || invoices.value.some((item) => item.id === invoice.id)) return
  invoices.value = [invoice, ...invoices.value]
}

async function onUploadCompleted() {
  await loadUserInvoices()
  showToast('发票已保存到你的个人发票夹')
}

async function openClaimCreateModal() {
  if (!selected.value.size) {
    showToast('请先在发票列表勾选待报销发票')
    return
  }
  await navigateToPage('reimburse')
  await nextTick()
  reimburse.value?.openCreateModal()
}

async function onClaimCreated(name: string) {
  selected.value = new Set()
  await loadUserInvoices()
  showToast(`已创建「${name}」`)
}

async function onClaimChanged() {
  await loadUserInvoices()
}

function folderIconKey(name: string | undefined) {
  return name && folderIcons[name] ? name : 'folder'
}

function folderInvoiceCount(id: string) {
  return invoices.value.filter((invoice) => invoice.folder === id).length
}

function isFolderActive(id: string) {
  return currentPage.value === 'all_invoice' && activeScope.value === 'folder' && activeFolder.value === id
}

function isNavActive(page: string, scope?: WorkspaceScope, folderId = '') {
  if (scope === 'all') return currentPage.value === 'all_invoice' && activeScope.value === 'all'
  if (scope === 'unlinked' || scope === 'linked') return currentPage.value === scope
  if (scope === 'folder') return isFolderActive(folderId)
  return currentPage.value === page
}

function openNewFolder() {
  closeSidebar()
  folderDialog.value = { open: true, mode: 'form', folder: null }
}

function openFolderMenu(folder: Folder) {
  folderDialog.value = { open: true, mode: 'settings', folder }
}

function closeFolderDialog() {
  folderDialog.value = { open: false, mode: 'form', folder: null }
}

function onFolderRename(folder: Folder) {
  folderDialog.value = { open: true, mode: 'form', folder }
}

async function onFolderSaved(_folder: Folder, editing: boolean) {
  closeFolderDialog()
  await loadUserInvoices()
  showToast(editing ? '文件夹已更新' : '文件夹已创建')
}

async function onFolderDeleted(id: string) {
  if (activeFolder.value === id) setScope('all')
  closeFolderDialog()
  await loadUserInvoices()
  showToast('文件夹已删除')
}

function onDocumentClick(event: MouseEvent) {
  const target = event.target as Element | null
  if (!target) return
  if (
    addMenuOpen.value &&
    !target.closest('#addMenu') &&
    !target.closest('#addDropdown')
  ) {
    addMenuOpen.value = false
  }
}

function onWindowInvoicesChanged() {
  void loadUserInvoices()
}

function onWindowToast(event: Event) {
  const detail = (event as CustomEvent<unknown>).detail
  if (typeof detail === 'string') showToast(detail)
}

onMounted(() => {
  void loadCurrentUser()
  void loadCategories()
  void loadUserInvoices()
  document.addEventListener('click', onDocumentClick)
  window.addEventListener('invoices:changed', onWindowInvoicesChanged)
  window.addEventListener('workspace:toast', onWindowToast)
})

onBeforeUnmount(() => {
  clearTimeout(toastTimer)
  document.removeEventListener('click', onDocumentClick)
  window.removeEventListener('invoices:changed', onWindowInvoicesChanged)
  window.removeEventListener('workspace:toast', onWindowToast)
})
  return {
    library,
    uploadDialog,
    reimburse,
    shared,
    shareRows,
    categories,
    categoryError,
    personalTab,
    me,
    invoices,
    folders,
    selected,
    activeScope,
    activeFolder,
    loadError,
    sidebarOpen,
    addMenuOpen,
    toastMessage,
    toastVisible,
    folderDialog,
    currentPage,
    isWorkspacePage,
    selectedIds,
    linkedInvoices,
    allCount,
    unlinkedCount,
    linkedCount,
    claimCount,
    showToast,
    loadCategories,
    loadUserInvoices,
    toggleNav,
    closeSidebar,
    setScope,
    handlePageLink,
    handleScopeClick,
    openPersonal,
    published,
    openUploadDialog,
    handleAddAction,
    onInvoiceSaved,
    onUploadCompleted,
    openClaimCreateModal,
    onClaimCreated,
    onClaimChanged,
    folderIconKey,
    folderInvoiceCount,
    isFolderActive,
    isNavActive,
    openNewFolder,
    openFolderMenu,
    closeFolderDialog,
    onFolderRename,
    onFolderSaved,
    onFolderDeleted,
  }
}

export type WorkspaceState = ReturnType<typeof useWorkspace>

export const workspaceKey: InjectionKey<WorkspaceState> = Symbol('workspace')

export function useWorkspaceContext(): WorkspaceState {
  const state = inject(workspaceKey)
  if (!state) throw new Error('工作台状态未提供')
  return state
}