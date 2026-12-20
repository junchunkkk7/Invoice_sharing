import { createRouter, createWebHistory } from 'vue-router'
import LoginView from '@/views/LoginView.vue'
import RegisterView from '@/views/RegisterView.vue'
import WorkspaceView from '@/views/WorkspaceView.vue'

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

export default router