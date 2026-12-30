import { createRouter, createWebHistory } from 'vue-router'
import LoginView from '@/views/LoginView.vue'
import RegisterView from '@/views/RegisterView.vue'
import RegistrationStatusView from '@/views/RegistrationStatusView.vue'
import WorkspaceView from '@/views/WorkspaceView.vue'
import AdminLoginView from '@/views/AdminLoginView.vue'
import AdminView from '@/views/AdminView.vue'
import { adminSections, sectionMetaMap, sectionPaths } from '@/views/admin/data'
import PointsMallView from '@/views/PointsMallView.vue'

// 工作台每个页面都有独立路径：/index/all、/index/reimburse、/index/unlinked 等。
const workspacePages = [
  'reimburse',
  'unlinked',
  'linked',
  'projectShare',
  'verify',
  'mail',
  'trash',
  'imports',
  'personal',
  'home',
] as const
type WorkspacePage = 'all_invoice' | typeof workspacePages[number]

const workspacePageByName = new Map<string, WorkspacePage>([
  ['all', 'all_invoice'],
  ['all_invoice', 'all_invoice'],
  ...workspacePages.map((page): [string, WorkspacePage] => [page.toLowerCase(), page]),
])

function workspacePath(page: WorkspacePage) {
  return page === 'all_invoice' ? '/index/all' : `/index/${page}`
}

const router = createRouter({
  history: createWebHistory('/'),
  routes: [
    { path: '/', name: 'login', component: LoginView },
    { path: '/register', name: 'register', component: RegisterView },
    { path: '/registration-status', name: 'registration-status', component: RegistrationStatusView, meta: { title: '票夹-注册审核状态' } },
    // 管理员界面独立入口：登录页与后台页面分开，普通用户账号无法进入
    { path: '/admin/login', name: 'admin-login', component: AdminLoginView, meta: { title: '票夹-管理员登录' } },
    // 管理后台每个侧边栏分区都有独立地址，刷新或直接粘贴链接都能定位到对应页面
    { path: '/admin', redirect: sectionPaths.dashboard },
    ...adminSections.map((section) => ({
      path: sectionPaths[section],
      name: `admin-${section}`,
      component: AdminView,
      meta: { title: `票夹-管理平台 · ${sectionMetaMap[section].title}`, adminSection: section },
    })),
    // 未知的管理后台子路径回到工作台，避免落到普通用户入口
    { path: '/admin/:pathMatch(.*)*', redirect: sectionPaths.dashboard },
    {
      path: '/index',
      // 兼容旧的 /index#personal 等 hash 地址，其余情况进入全部发票独立路径。
      redirect: (to) => {
        const page = workspacePageByName.get(decodeURIComponent(to.hash.slice(1)).toLowerCase())
        return page ? workspacePath(page) : '/index/all'
      },
    },
    { path: '/index/all', name: 'workspace', component: WorkspaceView, meta: { page: 'all_invoice' } },
    { path: '/index/all_invoice', redirect: '/index/all' },
    { path: '/index/points', name: 'points-mall', component: PointsMallView },
    ...workspacePages.map((page) => ({
      path: `/index/${page}`,
      name: `workspace-${page}`,
      component: WorkspaceView,
      meta: { page },
    })),
    { path: '/index/:pathMatch(.*)*', redirect: '/index/all' },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

// 兼容旧的 /index#personal、/index#unlinked 等 hash 地址（含服务端重定向到 /index/all 后保留下来的 hash）。
router.beforeEach((to) => {
  if (!to.hash) return true
  const page = workspacePageByName.get(decodeURIComponent(to.hash.slice(1)).toLowerCase())
  if (!page) return true
  return { path: workspacePath(page), hash: '', replace: true }
})

// 浏览器标签页标题：管理后台使用独立标题，其余页面沿用默认标题。
const DEFAULT_TITLE = '票夹-电子发票共享平台'
router.afterEach((to) => {
  document.title = (to.meta.title as string | undefined) ?? DEFAULT_TITLE
})

export default router
