<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import '../styles/index.css'
import '../styles/shared-invoices.css'
import InvoiceLibrary from './InvoiceLibrary.vue'
import legacyBehavior from '../legacy/workspace.js?raw'
import extraBehavior from './workspace-extra.js?raw'
import SharedInvoices from './SharedInvoices.vue'
import ShareDialog from './ShareDialog.vue'
import PersonalCenter from './PersonalCenter.vue'
import { invoiceApi, type InvoiceCategory, type UserInvoice } from '@/api/invoices'

function toggleNav() {
  document.querySelector('.sidebar')?.classList.toggle('open')
}

function go(path: string) {
  void router.push(path)
}

// 底部工具栏的「添加发票」复用侧边栏上传入口，直接打开已有的上传弹窗。
function openUpload() {
  document.querySelector<HTMLButtonElement>('#addDropdown [data-action="upload"]')?.click()
}

const route = useRoute()
const router = useRouter()
const library = ref<InstanceType<typeof InvoiceLibrary>>()

const shared = ref<InstanceType<typeof SharedInvoices>>()
const shareRows = ref<UserInvoice[]>()
const categories = ref<InvoiceCategory[]>([])
const categoryError = ref('')
const personalTab = ref<'import' | 'categories'>('import')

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
    <a class="brand" href="/index"><span class="logo" aria-hidden="true">票</span><span class="brand-name">票夹<small>INVOICE BOX</small></span></a>
    <div class="top-context">个人发票库 <span>·</span> 服务器同步</div>
    <div class="account">
      <span class="avatar">林</span><span>当前用户<small>发票同步到服务器</small></span>
      <button id="accountMenu" type="button" @click="openPersonal('import')">个人中心</button>
    </div>
  </header>

  <aside class="sidebar" aria-label="发票工作台导航">
    <button class="add-trigger" id="addMenu"><span>＋ 添加发票</span><span>⌄</span></button>
    <div class="dropdown" id="addDropdown">
      <button data-action="upload">上传发票文件</button>
      <button data-action="wechat">微信发票夹添加</button>
      <button data-action="camera">手机拍照添加</button>
    </div>
    <a class="nav-item active" href="/index" data-scope="all"><i class="nav-icon" data-nav-icon="all" aria-hidden="true"></i>全部发票 <span class="count" id="allCount">2</span></a>
    <div class="nav-sep" role="separator"></div>
    <a class="nav-item" href="/index/reimburse"><i class="nav-icon" data-nav-icon="claim" aria-hidden="true"></i>报销单 <span class="count" id="claimCount">0</span></a>
    <a class="nav-item sub" href="/index" data-scope="unlinked"><i class="nav-icon" data-nav-icon="pending" aria-hidden="true"></i>待报销 <span class="count" id="unlinkedCount">2</span></a>
    <a class="nav-item sub" href="/index" data-scope="linked"><i class="nav-icon" data-nav-icon="linked" aria-hidden="true"></i>已关联 <span class="count" id="linkedCount">0</span></a>
    <div class="nav-sep" role="separator"></div>
    <a class="nav-item" id="projectShareNav" href="/index/projectShare"><i class="nav-icon" data-nav-icon="projectShare" aria-hidden="true"></i>共享发票</a>
    <div class="nav-sep" role="separator"></div>
    <a class="nav-item" href="/index/verify"><i class="nav-icon" data-nav-icon="verify" aria-hidden="true"></i>模拟查验说明</a>
    <a class="nav-item" href="/index/mail"><i class="nav-icon" data-nav-icon="mail" aria-hidden="true"></i>收票邮箱</a>
    <a class="nav-item" href="/index/trash"><i class="nav-icon" data-nav-icon="trash" aria-hidden="true"></i>回收站</a>
    <a class="nav-item" href="/index/imports"><i class="nav-icon" data-nav-icon="history" aria-hidden="true"></i>导入记录</a>
    <div class="nav-sep" role="separator"></div>
    <div class="nav-group-label nav-group-spaced folder-head">自定义文件夹
      <button id="newFolder" aria-label="新建文件夹">＋</button>
    </div>
    <div id="customFolders"></div>
  </aside>

  <main id="workspace" class="workspace">
    <InvoiceLibrary ref="library" :categories="categories" @share="shareRows = $event"
      @manage-categories="openPersonal('categories')" />
  </main>

  <footer v-if="currentPage() === 'all_invoice'" class="workspace-dock" aria-label="发票快捷操作">
    <button type="button" class="dock-item dock-orange" @click="openUpload()">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>
      <span>添加发票</span>
    </button>
    <button type="button" class="dock-item dock-green" @click="go('/index/reimburse')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20V4a.5.5 0 0 1 .5-.5Z"/><path d="M14 3.5V8h4M10 12h5M10 15.5h5"/></svg>
      <span>生成报销单</span>
    </button>
    <button type="button" class="dock-item dock-blue" @click="go('/index/projectShare')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="2.2"/><circle cx="17" cy="6" r="2.2"/><circle cx="17" cy="18" r="2.2"/><path d="m8 11 7-4M8 13l7 4"/></svg>
      <span>共享发票</span>
    </button>
    <button type="button" class="dock-item dock-teal" @click="go('/index/verify')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 19 6v5c0 4.5-3 7.6-7 8.9-4-1.3-7-4.4-7-8.9V6z"/><path d="m9 12 2 2 4-4.2"/></svg>
      <span>发票查验</span>
    </button>
    <button type="button" class="dock-item dock-violet" @click="openPersonal('categories')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg>
      <span>修改分类</span>
    </button>
    <button type="button" class="dock-item dock-red" @click="go('/index/trash')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h15M9.5 7V5.2a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7M7 7l.8 12.1a1 1 0 0 0 1 .9h6.4a1 1 0 0 0 1-.9L17 7M10 11v5M14 11v5"/></svg>
      <span>回收站</span>
    </button>
  </footer>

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
    <div class="eyebrow">INVOICE MAILBOX</div>
    <h1>收票邮箱</h1>
    <p>集中查看邮箱导入的发票附件。</p>
    <div class="placeholder-card">
      <div class="big-icon">✉</div>
      <h2>连接你的收票邮箱</h2>
      <p>原型演示：点击连接后显示授权确认，不会连接真实邮箱。</p>
      <button class="primary" id="connectMail">连接邮箱</button>
    </div>
    <button class="back-btn" data-back>← 返回发票列表</button>
  </section>

  <section class="simple-page page-view verification-page" id="verify">
    <header class="verification-header">
      <h1>发票信息</h1>
      <div class="verification-quota">本地演示 <span>可用模拟次数：不限</span></div>
    </header>
    <nav class="verification-actions" aria-label="查验相关操作">
      <button type="button" class="scan-action" id="scanInvoice">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/></svg>
        扫码查验
      </button>
      <button type="button" data-scroll-to="verify-notes">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5zM9 8h6M9 12h6M9 16h4"/></svg>
        发票查验说明
      </button>
      <button type="button" data-scroll-to="verify-results">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
        查验结果说明
      </button>
    </nav>
    <aside class="verification-info" id="verify-notes">
      <p>本地演示界面，不连接税务机关或电子发票服务平台。以下查验范围和次数为参考说明，具体以官方平台当前规则为准。</p>
      <ul>
        <li>支持增值税专用发票、增值税普通发票（折叠票）、增值税普通发票（卷票）、增值税电子普通发票（含收费公路通行费增值税电子普通发票）、机动车销售统一发票、二手车销售统一发票、铁路电子客票、航空运输电子客票行程单等类型。</li>
        <li>参考说明：当日开具发票当日可查询。</li>
        <li>参考说明：每份发票每日最多可查询 5 次。</li>
        <li>参考说明：可查询近 5 年内开具的发票。</li>
      </ul>
    </aside>
    <form class="verification-form" id="verificationForm" novalidate>
      <label class="verification-field required" for="verifyNumber">发票号码
        <input
          id="verifyNumber"
          name="invoiceNumber"
          inputmode="numeric"
          maxlength="30"
          autocomplete="off"
          placeholder="发票右上角的数字"
          required
        >
      </label>
      <label class="verification-field" for="verifyCode">发票代码 <span class="field-hint" title="全电票可不填写" aria-label="全电票可不填写">ⓘ</span>
        <input
          id="verifyCode"
          name="invoiceCode"
          inputmode="numeric"
          maxlength="20"
          autocomplete="off"
          placeholder="发票右上角的数字，全电票可不填"
        >
      </label>
      <label class="verification-field required" for="verifyDate">开票日期
        <input
          id="verifyDate"
          name="invoiceDate"
          inputmode="numeric"
          maxlength="8"
          autocomplete="off"
          placeholder="YYYYMMDD，例如 20241001"
          required
        >
      </label>
      <label class="verification-field" for="verifyAmount">开具金额 <span class="field-hint" title="按发票票面填写" aria-label="按发票票面填写">ⓘ</span>
        <input
          id="verifyAmount"
          name="amount"
          inputmode="decimal"
          autocomplete="off"
          placeholder="总金额（不输入 ¥ 等符号）"
        >
      </label>
      <label class="verification-field" for="verifyCodeTail">检验码（后 6 位） <span class="field-hint" title="部分发票类型需要填写" aria-label="部分发票类型需要填写">ⓘ</span>
        <input
          id="verifyCodeTail"
          name="checkCode"
          inputmode="numeric"
          maxlength="6"
          autocomplete="off"
          placeholder="请输入检验码后 6 位或 5 位"
        >
      </label>
      <div class="verification-form-actions">
        <button type="button" class="verification-submit" id="verifyBtn">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 6v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="m8.5 12 2.3 2.3 4.7-5"/></svg>
          查验
        </button>
        <button type="reset" class="verification-reset" id="verifyReset">重置</button>
      </div>
    </form>
    <div class="verification-result-note" id="verifyResult" role="status" aria-live="polite">填写发票号码和开票日期，可查看本地模拟交互结果。</div>
    <section class="verification-result-guide" id="verify-results">
      <h2>查验结果说明</h2>
      <div class="result-states" aria-label="模拟查验状态示例">
        <article class="result-card normal">
          <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 40 10v11c0 11-6.5 18.5-16 23C14.5 39.5 8 32 8 21V10z"/><path d="m16 23 5.5 5.5L32 17"/></svg>
          <h3>模拟结果：信息一致</h3>
          <p>演示状态，不代表真实查验</p>
        </article>
        <article class="result-card risk">
          <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5 45 42H3z"/><path d="M24 17v12m0 6v.5"/></svg>
          <h3>模拟结果：信息不一致</h3>
          <p>演示状态，不代表真实查验</p>
        </article>
        <article class="result-card pending">
          <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5 45 42H3z"/><path d="M24 17v12m0 6v.5"/></svg>
          <h3>未完成模拟查验</h3>
          <p>请求未完成，无法给出模拟结果</p>
        </article>
      </div>
      <ul class="verify-notes">
        <li>本原型不会查询或判断发票真伪，不会将模拟状态标为“查验通过”。</li>
        <li>真实业务请通过税务机关认可渠道核验；对结果有疑问请核对发票原件。</li>
      </ul>
    </section>
    <button class="back-btn" data-back>← 返回发票列表</button>
  </section>

  <section class="simple-page page-view reimbursement-screen" id="reimburse">
    <div class="reimburse-wrap">
      <div class="reimburse-heading">
        <div>
          <div class="reimburse-eyebrow"><i></i> REIMBURSEMENT WORKSPACE / 个人发票</div>
          <h1>报销单管理</h1>
          <p>把发票整理成清晰的报销记录，随时回看关联明细。</p>
        </div>
        <span class="reimburse-local-badge"><i></i> 服务器归档</span>
      </div>
      <section class="reimburse-hero">
        <div class="reimburse-hero-copy">
          <div class="reimburse-kicker"><i></i> CLAIMS & ARCHIVE <span>·</span> LOCAL DEMO</div>
          <h2>从一张发票，<br><em>到一份完整报销。</em></h2>
          <p>选中待报销发票，创建报销单；已关联的发票会自动更新状态。</p>
          <button class="reimburse-hero-button" id="selectPendingInvoices">选择待报销发票 <b>↗</b></button>
          <small>报销记录保存在个人账户</small>
        </div>
        <div class="reimburse-visual" aria-hidden="true">
          <div class="claim-orbit orbit-x"></div>
          <div class="claim-orbit orbit-y"></div>
          <div class="claim-flow flow-one"></div>
          <div class="claim-flow flow-two"></div>
          <div class="claim-doc doc-one"><small>电子发票</small><b>¥295.00</b><i></i><i></i></div>
          <div class="claim-doc doc-two"><small>电子发票</small><b>¥128.50</b><i></i><i></i></div>
          <div class="claim-archive"><span>✓</span><b>报销单</b><small>已归档</small></div>
          <div class="claim-check">✓ 关联完成</div>
          <i class="claim-spark">✳</i>
        </div>
        <div class="reimburse-hero-foot"><span><b id="heroPendingCount">02</b> 张发票待处理</span><i></i><span>关联后，发票状态会自动更新</span><span>每张发票仅关联一次 ↗</span></div>
      </section>
      <div class="reimburse-stats">
        <article><small>报销单总数</small><strong id="reimburseClaimTotal">00</strong><span>份报销记录</span><i class="stat-icon green">▤</i></article>
        <article><small>待报销发票</small><strong id="reimbursePendingTotal">02</strong><span>张尚未关联报销单</span><i class="stat-icon orange">◷</i></article>
        <article><small>已关联发票</small><strong id="reimburseLinkedTotal">00</strong><span>张已进入报销归档</span><i class="stat-icon blue">✓</i></article>
        <article class="reimburse-total-stat"><small>待报销金额</small><strong id="reimburseAmount">¥423.50</strong><span>根据待报销发票汇总</span><i class="stat-icon dark">¥</i></article>
      </div>
      <div class="reimburse-layout">
        <section class="reimburse-main-panel">
          <div class="reimburse-panel-head">
            <div>
              <small>YOUR CLAIMS</small>
              <h2>报销单记录 <span id="reimburseRecordBadge">0</span></h2>
            </div>
            <button class="reimburse-select-link" id="selectPendingInvoices2">＋ 从待报销发票创建</button>
          </div>
          <div class="reimburse-create">
            <div class="create-step">01</div>
            <div class="create-fields">
              <label for="reimburseName">报销单名称</label>
              <input id="reimburseName" maxlength="100" aria-label="报销单名称" placeholder="例如：五月差旅报销">
              <small>先在发票列表勾选待报销发票，再创建报销单。</small>
            </div>
            <button class="primary" id="makeReimburse">创建报销单 <span>↗</span></button>
          </div>
          <div id="reimburseOutput"></div>
        </section>
        <aside class="reimburse-side">
          <article class="claim-guide">
            <div class="guide-icon">✳</div>
            <small>简单三步</small>
            <h2>报销整理流程</h2>
            <div class="guide-step"><i>1</i><span><b>选择发票</b><small>在列表勾选待报销发票</small></span></div>
            <div class="guide-step"><i>2</i><span><b>创建报销单</b><small>填写名称，保存报销记录</small></span></div>
            <div class="guide-step"><i>3</i><span><b>查看归档</b><small>回看报销单和发票明细</small></span></div>
            <p>已关联发票不能重复移动或创建报销单。</p>
          </article>
          <article class="claim-demo-note">
            <span>i</span>
            <p><b>报销说明</b> 关联状态会同步到服务器，不会提交到财务系统。</p>
          </article>
        </aside>
      </div>
      <button class="back-btn" data-back>← 返回发票列表</button>
    </div>
  </section>

  <section class="simple-page page-view" id="trash">
    <div class="eyebrow">RECYCLE BIN</div>
    <h1>回收站</h1>
    <p>已删除的个人发票可在此恢复，已共享的副本不受影响。</p>
    <div id="trashList"></div>
    <button class="back-btn" data-back>← 返回发票列表</button>
  </section>

  <section class="simple-page page-view" id="imports">
    <div class="eyebrow">IMPORT HISTORY</div>
    <h1>导入记录</h1>
    <p>查看当前浏览器记录的文件导入历史。</p>
    <div id="historyList" class="placeholder-card"></div>
    <button class="back-btn" data-back>← 返回发票列表</button>
  </section>

  <section class="simple-page page-view shared-invoices-page" id="projectShare">
    <SharedInvoices ref="shared" @share="shareRows = []" @changed="library?.changed($event)" />
  </section>
  <ShareDialog v-if="shareRows" :initial="shareRows" @close="shareRows = undefined" @published="published" />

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
    accept="image/jpeg,image/png,image/webp,image/bmp,.jpg,.jpeg"
    multiple
    hidden
  >
</template>
