import { createRouter, createWebHistory } from 'vue-router'
import LoginView from '@/views/LoginView.vue'
import RegisterView from '@/views/RegisterView.vue'
import WorkspaceView from '@/views/WorkspaceView.vue'

// 工作台每个页面都有独立路径：/index 以及 /index/<page>。
const workspacePages = [
  'all_invoice',
  'reimburse',
  'projectShare',
  'verify',
  'mail',
  'trash',
  'imports',
  'personal',
  'home',
] as const
type WorkspacePage = typeof workspacePages[number]

const workspacePageByName = new Map<string, WorkspacePage>(
  workspacePages.map((page) => [page.toLowerCase(), page]),
)

function workspacePath(page: WorkspacePage) {
  return page === 'all_invoice' ? '/index' : `/index/${page}`
}

const router = createRouter({
  history: createWebHistory('/'),
  routes: [
    { path: '/', name: 'login', component: LoginView },
    { path: '/register', name: 'register', component: RegisterView },
    { path: '/index', name: 'workspace', component: WorkspaceView, meta: { page: 'all_invoice' } },
    { path: '/index/all_invoice', redirect: '/index' },
    ...workspacePages
      .filter((page) => page !== 'all_invoice')
      .map((page) => ({
        path: `/index/${page}`,
        name: `workspace-${page}`,
        component: WorkspaceView,
        meta: { page },
      })),
    { path: '/index/:pathMatch(.*)*', redirect: '/index' },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

// 兼容旧的 hash 地址：/index#personal → /index/personal。
router.beforeEach((to) => {
  if (to.path !== '/index' || !to.hash) return true
  const page = workspacePageByName.get(decodeURIComponent(to.hash.slice(1)).toLowerCase())
  if (!page) return true
  return { path: workspacePath(page), hash: '', replace: true }
})

export default router