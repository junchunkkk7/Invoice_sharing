<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import '../styles/index.css'
import '../styles/shared-invoices.css'
import '../styles/upload.css'
import '../styles/mail.css'
import '../styles/imports.css'
import '../styles/trash.css'
import '../styles/verify.css'
import InvoiceLibrary from './InvoiceLibrary.vue'
import legacyBehavior from '../legacy/workspace.js?raw'
import extraBehavior from './workspace-extra.js?raw'
import emptyClaimsSvg from '../assets/empty-claims.svg?raw'
import brandLogo from '../assets/brand-logo.png'
import SharedInvoices from './SharedInvoices.vue'
import ShareDialog from './ShareDialog.vue'
import MailboxView from './MailboxView.vue'
import ImportHistoryView from './ImportHistoryView.vue'
import TrashView from './TrashView.vue'
import VerifyView from './VerifyView.vue'
import PersonalCenter from './PersonalCenter.vue'
import { invoiceApi, type InvoiceCategory, type UserInvoice } from '@/api/invoices'

function toggleNav() {
  document.querySelector('.sidebar')?.classList.toggle('open')
}

const route = useRoute()
const router = useRouter()
const library = ref<InstanceType<typeof InvoiceLibrary>>()

const shared = ref<InstanceType<typeof SharedInvoices>>()
const shareRows = ref<UserInvoice[]>()
const categories = ref<InvoiceCategory[]>([])
const categoryError = ref('')
const personalTab = ref<'import' | 'categories' | 'security'>('import')
// 当前登录用户信息，由 /api/auth/me 返回；未加载完成时为 null
const me = ref<{ id: number | null; username: string } | null>(null)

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

function currentPage() {
  return typeof route.meta.page === 'string' ? route.meta.page : 'all_invoice'
}

function openPersonal(tab: 'import' | 'categories') {
  personalTab.value = tab
  if (currentPage() !== 'personal') void router.push('/index/personal')
  if (categoryError.value) void loadCategories()
}

function published(ids: string[]) {
  shareRows.value = undefined
  library.value?.changed(`已共享 ${ids.length} 张发票`)
  if (currentPage() === 'projectShare') shared.value?.showPublished(ids[0])
}

// 路由变化时通知 legacy 脚本切换对应页面（包括浏览器前进/后退）。
watch(
  () => route.meta.page,
  (page) => {
    const browserWindow = window as Window & { __workspaceRouteChanged?: (page: string) => void }
    browserWindow.__workspaceRouteChanged?.(typeof page === 'string' ? page : 'all_invoice')
  },
)

onMounted(() => {
  void loadCurrentUser()
  void loadCategories()
  const browserWindow = window as Window & {
    __invoiceWorkspaceInitialized?: boolean
    invoiceApi?: typeof invoiceApi
    invoiceLibrary?: InstanceType<typeof InvoiceLibrary>
    workspaceNavigate?: (path: string) => void
  }
  browserWindow.invoiceApi = invoiceApi
  browserWindow.invoiceLibrary = library.value
  browserWindow.workspaceNavigate = (path: string) => router.push(path)
  if (browserWindow.__invoiceWorkspaceInitialized) return
  browserWindow.__invoiceWorkspaceInitialized = true
  const script = document.createElement('script')
  script.textContent = `${legacyBehavior}\n${extraBehavior}`
  document.body.append(script)
})
</script>

<template>
  <header class="topbar">
    <button class="library-menu" aria-label="切换导航" @click="toggleNav">☰</button>
    <a class="brand" href="/index/all"><img class="brand-logo" :src="brandLogo" alt="票夹 · 发票共享助手"></a>
    <div class="top-actions">
      <nav class="top-links" aria-label="快捷入口">
        <a href="/index/verify">发票查验</a>
        <a href="/index/imports">导入记录</a>
        <a href="/index/personal">个人中心</a>
      </nav>
      <button id="accountMenu" class="account-pill" type="button" aria-label="打开个人中心" @click="openPersonal('import')">
        <span class="avatar">{{ me ? me.username.slice(0, 1) : '客' }}</span>
        <span class="account-name">{{ me ? me.username : '未登录' }}<small>普通用户</small></span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      <form action="/logout" method="post">
        <button class="logout-button" type="submit">退出登录</button>
      </form>
    </div>
  </header>

  <aside class="sidebar" aria-label="发票工作台导航">
    <button class="add-trigger" id="addMenu">
      <span class="add-trigger-label"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>添加发票</span>
      <svg class="add-trigger-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </button>
    <div class="dropdown" id="addDropdown">
      <button data-action="upload">上传发票文件</button>
      <button data-action="wechat">微信发票夹添加</button>
      <button data-action="camera">手机拍照添加</button>
    </div>
    <div class="sidebar-menu">
      <a class="nav-item active" href="/index/all" data-scope="all"><i class="nav-icon" data-nav-icon="all" aria-hidden="true"></i>全部发票 <span class="count" id="allCount">2</span></a>
      <div class="nav-sep" role="separator"></div>
      <a class="nav-item" href="/index/mail"><i class="nav-icon" data-nav-icon="mail" aria-hidden="true"></i>收票邮箱</a>
      <a class="nav-item" href="/index/verify"><i class="nav-icon" data-nav-icon="verify" aria-hidden="true"></i>发票查验</a>
      <a class="nav-item" href="/index/reimburse"><i class="nav-icon" data-nav-icon="claim" aria-hidden="true"></i>报销单 <span class="count" id="claimCount">0</span></a>
      <a class="nav-item sub" href="/index/unlinked" data-scope="unlinked"><i class="nav-icon" data-nav-icon="pending" aria-hidden="true"></i>待报销 <span class="count" id="unlinkedCount">2</span></a>
      <a class="nav-item sub" href="/index/linked" data-scope="linked"><i class="nav-icon" data-nav-icon="linked" aria-hidden="true"></i>已关联 <span class="count" id="linkedCount">0</span></a>
      <a class="nav-item" id="projectShareNav" href="/index/projectShare"><i class="nav-icon" data-nav-icon="projectShare" aria-hidden="true"></i>共享发票</a>
      <a class="nav-item" href="/index/trash"><i class="nav-icon" data-nav-icon="trash" aria-hidden="true"></i>回收站</a>
      <a class="nav-item" href="/index/imports"><i class="nav-icon" data-nav-icon="history" aria-hidden="true"></i>导入记录</a>
      <div class="nav-sep" role="separator"></div>
      <div class="nav-group-label nav-group-spaced folder-head">自定义文件夹
        <button id="newFolder" aria-label="新建文件夹"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
      </div>
      <div id="customFolders"></div>
    </div>
  </aside>

  <main id="workspace" class="workspace">
    <InvoiceLibrary ref="library" :categories="categories" @share="shareRows = $event"
      @manage-categories="openPersonal('categories')" />
  </main>

  <section id="personal" class="simple-page page-view personal-page">
    <PersonalCenter v-model:tab="personalTab" :categories="categories" :category-error="categoryError"
      @categories-changed="loadCategories" @invoices-changed="library?.changed($event)" />
  </section>

  <section class="marketing page-view" id="home">
    <div class="hero">
      <div class="hero-copy">
        <div class="eyebrow">SMART INVOICE ASSISTANT</div>
        <h1><em>整理发票用</em>水果票票<br><em>智能高效</em>更轻松</h1>
        <p>在本地演示发票字段校对、文件夹整理与报销归档；不会连接真实邮箱或税务查验服务。</p>
        <button class="primary" data-back>开始使用</button>
      </div>
      <div class="hero-visual">
        <div class="fruit">🍊</div>
        <div class="receipt">电子发票
          <hr>
          开票日期：2026-05-05
          <hr>
          价税合计 ¥295.00
        </div>
        <span>✦</span>
      </div>
    </div>
    <div class="feature-strip"><b>字段校对</b><span>识别发票后，核对字段并保存</span><b>轻松整理</b><span>搜索、分类、文件夹和批量工具</span><b>安全收纳</b><span>报销记录保存在个人账户</span></div>
  </section>

  <section class="simple-page page-view" id="mail">
    <MailboxView :username="me?.username" />
  </section>

  <section class="simple-page page-view verify-page" id="verify">
    <VerifyView />
  </section>

  <section class="simple-page page-view reimbursement-screen is-empty" id="reimburse">
    <header class="rb-head">
      <h1 class="rb-title">报销单</h1>
      <ul id="claimPagination" class="rb-pagination" aria-label="报销单分页"></ul>
    </header>

    <div class="rb-table" role="table" aria-label="报销单列表">
      <div class="rb-table-head" role="row">
        <div class="rb-th" role="columnheader">合集金额</div>
        <div class="rb-th" role="columnheader">报销单名称</div>
        <div class="rb-th" role="columnheader">报销项目</div>
        <div class="rb-th" role="columnheader">下载</div>
      </div>
      <div id="reimburseOutput" class="rb-table-body" role="rowgroup"></div>
      <div id="reimburseEmpty" class="rb-empty">
        <div class="rb-empty-art" role="img" aria-label="暂未归档报销单" v-html="emptyClaimsSvg"></div>
      </div>
    </div>

    <div id="claimCreateModal" class="rb-modal" hidden>
      <div class="rb-modal-card" role="dialog" aria-modal="true" aria-labelledby="claimCreateTitle">
        <h2 id="claimCreateTitle">创建报销单</h2>
        <p class="rb-modal-tip">已选择 <b id="claimCreateCount">0</b> 张发票，填写名称后归档。</p>
        <input id="reimburseName" maxlength="100" aria-label="报销单名称" placeholder="例如：差旅报销" autocomplete="off">
        <div class="rb-modal-actions">
          <button class="rb-modal-cancel" id="cancelClaimCreate" type="button">取消</button>
          <button class="primary" id="makeReimburse" type="button">创建报销单</button>
        </div>
      </div>
    </div>
  </section>

  <section class="simple-page page-view trash-page" id="trash">
    <TrashView :active="currentPage() === 'trash'" />
  </section>

  <section class="simple-page page-view" id="imports">
    <ImportHistoryView />
  </section>

  <section class="simple-page page-view shared-invoices-page" id="projectShare">
    <SharedInvoices ref="shared" @share="shareRows = []" @changed="library?.changed($event)" />
  </section>
  <ShareDialog v-if="shareRows" :initial="shareRows" @close="shareRows = undefined" @published="published" />

  <div class="upload-modal-backdrop" id="uploadModalBackdrop">
    <section class="upload-modal" id="uploadModal" role="dialog" aria-modal="true" aria-labelledby="uploadTitle" data-phase="empty">
      <header class="upload-head">
        <h2 id="uploadTitle">上传发票文件</h2>
        <button class="upload-close" id="cancelUploadTop" type="button" aria-label="关闭上传弹窗">×</button>
      </header>
      <div class="upload-panel" id="uploadPanel">
        <div class="dropzone upload-dropzone" id="dropzone" role="button" tabindex="0" aria-label="选择或拖放发票文件">
          <span class="upload-doc-icon" aria-hidden="true">
            <svg viewBox="0 0 64 72" fill="none">
              <path d="M10 3h30l14 14v46a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V9a6 6 0 0 1 6-6Z" fill="#ff6734"/>
              <path d="M40 3l14 14H44a4 4 0 0 1-4-4V3Z" fill="#ff9a73"/>
              <path d="M25 35v18M16 44h18" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
            </svg>
          </span>
          <strong><span class="upload-accent">点击</span>或<span class="upload-accent">拖拽</span>文件至此区域</strong>
          <small>支持 PDF、OFD、XML、PNG、JPG、TIFF 等格式</small>
          <small>单个文件大小不超过 10M</small>
        </div>
        <div class="upload-files-view" id="uploadFilesView">
          <div class="upload-tabs" role="tablist" aria-label="上传文件状态">
            <button class="upload-tab is-active" id="uploadTabFiles" data-upload-tab="files" type="button" role="tab" aria-selected="true">
              文件列表<span class="upload-tab-badge" id="uploadCountBadge">0</span>
            </button>
            <button class="upload-tab" id="uploadTabFailed" data-upload-tab="failed" type="button" role="tab" aria-selected="false">
              失败文件<span class="upload-tab-badge upload-tab-badge-fail" id="uploadFailBadge">0</span>
            </button>
          </div>
          <div class="file-list upload-file-list" id="fileList" aria-live="polite"></div>
          <div class="upload-done-summary" id="uploadDoneSummary" hidden>
            <p>识别完成，共 <b id="uploadDoneTotal">0</b> 个文件</p>
            <dl>
              <div><dt>进度</dt><dd class="is-accent" id="uploadDoneProgress">0/0</dd></div>
              <div><dt>成功</dt><dd class="is-success" id="uploadDoneSuccess">0</dd></div>
              <div><dt>失败</dt><dd class="is-fail" id="uploadDoneFail">0</dd></div>
            </dl>
          </div>
        </div>
        <div class="upload-panel-foot" id="uploadPanelFoot">
          <span class="upload-upload-count" id="uploadFileCountText">文件上传完成 <b>0</b></span>
          <button class="upload-add-more" id="uploadAddMore" type="button">继续添加</button>
          <label class="upload-dedupe" title="开启后自动跳过同名文件">
            <span>自动去重</span>
            <span class="upload-info-icon" aria-hidden="true">!</span>
            <input id="uploadDedupe" type="checkbox" role="switch" aria-label="自动去重">
            <span class="upload-switch" aria-hidden="true"></span>
          </label>
        </div>
      </div>
      <p class="field-error upload-field-error" id="uploadError" role="alert" hidden></p>
      <footer class="upload-actions">
        <button class="secondary" id="cancelUpload" type="button">取消</button>
        <button class="primary" id="startReview" type="button" disabled>智能识别</button>
      </footer>
    </section>
  </div>

  <div class="modal-backdrop" id="modalBackdrop">
    <section class="modal" role="dialog" aria-modal="true" aria-label="操作对话框">
      <button class="modal-close" id="modalClose">×</button>
      <div id="modalContent"></div>
    </section>
  </div>

  <div class="toast" id="toast" role="status" aria-live="polite"></div>

  <input
    id="fileInput"
    type="file"
    accept=".pdf,.ofd,.xml,.png,.jpg,.jpeg,.tif,.tiff,.webp,.bmp"
    multiple
    hidden
  >
</template>
