<!-- 工作台页头与侧边栏组件：展示品牌、快捷入口、账户入口、添加发票菜单、导航项和自定义文件夹。 -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import brandLogo from '../../assets/brand-logo.png'
import { actionIconSvg, folderIconSvg, navIconSvg } from '@/utils/workspaceIcons'
import { pointsApi } from '@/api/points'
import { useWorkspaceContext } from './useWorkspace'
import type { WorkspacePageId } from './types'

const {
  me,
  sidebarOpen,
  addMenuOpen,
  folders,
  allCount,
  claimCount,
  unlinkedCount,
  linkedCount,
  toggleNav,
  handleScopeClick,
  handlePageLink,
  openPersonal,
  handleAddAction,
  isNavActive,
  openNewFolder,
  folderIconKey,
  folderInvoiceCount,
  isFolderActive,
  openFolderMenu,
} = useWorkspaceContext()

// 普通用户账号下拉菜单：展示收票邮箱、常用入口、设置项、帮助与退出登录
const accountMenuOpen = ref(false)
const accountArea = ref<HTMLElement | null>(null)
const accountButton = ref<HTMLButtonElement | null>(null)
const helpDialog = ref<HTMLDialogElement | null>(null)
const contactDialog = ref<HTMLDialogElement | null>(null)
const pointsBalance = ref<number | null>(null)

const displayName = computed(() => me.value?.user?.display_name || me.value?.username || '未登录')
const accountInitial = computed(() => displayName.value.slice(0, 1))
// 工作台只服务普通用户账号；管理员账号独立保存在 admin_user 表，不会出现在这里
const roleLabel = computed(() => '普通用户')
const accountSubline = computed(() => {
  const login = me.value?.username
  return login && login !== displayName.value ? `${roleLabel.value} · ${login}` : roleLabel.value
})

function toggleAccountMenu() {
  accountMenuOpen.value = !accountMenuOpen.value
  if (accountMenuOpen.value) {
    sidebarOpen.value = false
    addMenuOpen.value = false
  }
}

function closeAccountMenu(returnFocus = false) {
  if (!accountMenuOpen.value) return
  accountMenuOpen.value = false
  if (returnFocus) accountButton.value?.focus()
}

function goPage(page: WorkspacePageId) {
  closeAccountMenu()
  handlePageLink(page)
}

function goPersonalTab(tab: 'import' | 'categories' | 'security') {
  closeAccountMenu()
  openPersonal(tab)
}

function openHelpDialog() {
  closeAccountMenu()
  helpDialog.value?.showModal()
}

function openContactDialog() {
  closeAccountMenu()
  contactDialog.value?.showModal()
}

function handleDocumentClick(event: MouseEvent) {
  if (!accountMenuOpen.value) return
  const target = event.target as Node | null
  if (target && accountArea.value?.contains(target)) return
  closeAccountMenu()
}

function handleDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closeAccountMenu(true)
}

async function loadPoints() {
  try {
    const data = await pointsApi.balance()
    pointsBalance.value = data.balance
  } catch {
    pointsBalance.value = null
  }
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick)
  document.addEventListener('keydown', handleDocumentKeydown)
  loadPoints()
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
  document.removeEventListener('keydown', handleDocumentKeydown)
})
</script>

<template>
  <header class="topbar">
    <button class="library-menu" aria-label="切换导航" @click="toggleNav">☰</button>
    <a class="brand" href="/index/all" @click.prevent="handleScopeClick('all')">
      <img class="brand-logo" :src="brandLogo" alt="票夹 · 发票共享助手">
    </a>
    <div class="top-actions">
      <nav class="top-links" aria-label="快捷入口">
        <a href="/index/verify" @click.prevent="handlePageLink('verify')">发票查验</a>
        <RouterLink to="/index/points">积分商城</RouterLink>
        <a href="/index/personal" @click.prevent="handlePageLink('personal')">个人中心</a>
      </nav>
      <div ref="accountArea" class="account-area">
        <button
          id="accountMenu"
          ref="accountButton"
          class="account-pill"
          type="button"
          aria-haspopup="menu"
          :aria-expanded="accountMenuOpen"
          aria-controls="accountDropdown"
          aria-label="打开账号菜单"
          @click="toggleAccountMenu"
        >
          <span class="avatar">{{ me ? me.username.slice(0, 1) : '客' }}</span>
          <span class="account-name">
            <span class="account-name-row">{{ me ? me.username : '未登录' }}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span>
            <small class="account-points">积分：<b>{{ pointsBalance ?? 0 }}</b></small>
          </span>
        </button>
        <Transition name="account-drop">
          <div v-if="accountMenuOpen" id="accountDropdown" class="account-dropdown" role="menu" aria-label="账号菜单">
            <div class="account-mail-card">
              <div class="account-mail-text">
                <b>收票邮箱</b>
                <small>连接 QQ / 163 邮箱收取发票</small>
              </div>
              <button class="account-mail-edit" type="button" role="menuitem" @click="goPage('mail')">编辑</button>
            </div>
            <div class="account-menu-list">
              <button class="account-menu-item" type="button" role="menuitem" @click="goPage('imports')">导入记录</button>
              <button class="account-menu-item" type="button" role="menuitem" @click="goPage('verify')">发票查验<small>每日每票限 5 次</small></button>
              <button class="account-menu-item" type="button" role="menuitem" @click="goPersonalTab('import')">功能设置</button>
              <button class="account-menu-item" type="button" role="menuitem" @click="goPersonalTab('security')">账号设置</button>
              <button class="account-menu-item" type="button" role="menuitem" @click="openHelpDialog">帮助与反馈</button>
              <button class="account-menu-item" type="button" role="menuitem" @click="openContactDialog">联系我们</button>
            </div>
            <form class="account-logout-form" action="/logout" method="post">
              <button class="account-logout" type="submit" role="menuitem">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5v8"/><path d="M7.4 6.3a7.5 7.5 0 1 0 9.2 0"/></svg>
                退出登录
              </button>
            </form>
          </div>
        </Transition>
      </div>
    </div>
  </header>

  <!-- 账号菜单里的帮助与联系我们弹窗 -->
  <dialog ref="helpDialog" class="account-info-dialog" aria-labelledby="accountHelpTitle">
    <form method="dialog" class="account-info-body">
      <h2 id="accountHelpTitle">帮助与反馈</h2>
      <ul class="account-info-list">
        <li>上传发票：点击左侧「添加发票」，选择上传发票文件。</li>
        <li>邮件收票：在「收票邮箱」连接 QQ 或 163 邮箱后同步附件。</li>
        <li>发票查验：在「发票查验」中与本人票夹内的发票比对号码、日期和金额。</li>
        <li>问题反馈：本机演示版请将问题直接反馈给管理员账号。</li>
      </ul>
      <footer><button type="submit" class="account-info-close">知道了</button></footer>
    </form>
  </dialog>
  <dialog ref="contactDialog" class="account-info-dialog" aria-labelledby="accountContactTitle">
    <form method="dialog" class="account-info-body">
      <h2 id="accountContactTitle">联系我们</h2>
      <p class="account-info-lead">票夹 · 本地演示版</p>
      <p>账号开通、密码重置或使用中遇到问题，请联系本机管理员处理；管理员可在管理后台重置密码与审批账号申请。</p>
      <footer><button type="submit" class="account-info-close">关闭</button></footer>
    </form>
  </dialog>

  <aside class="sidebar" :class="{ open: sidebarOpen }" aria-label="发票工作台导航">
    <button class="add-trigger" id="addMenu" type="button" :aria-expanded="addMenuOpen" @click="addMenuOpen = !addMenuOpen">
      <span class="add-trigger-label"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>添加发票</span>
      <svg class="add-trigger-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </button>
    <div class="dropdown" id="addDropdown" :class="{ open: addMenuOpen }">
      <button data-action="upload" type="button" @click="handleAddAction('upload')">
        <span v-html="actionIconSvg('upload')"></span><span>上传发票文件</span>
      </button>
      <button data-action="wechat" type="button" @click="handleAddAction('wechat')">
        <span v-html="actionIconSvg('mail')"></span><span>微信发票夹添加</span>
      </button>
      <button data-action="camera" type="button" @click="handleAddAction('camera')">
        <span v-html="actionIconSvg('camera')"></span><span>手机拍照添加</span>
      </button>
    </div>
    <div class="sidebar-menu">
      <a
        class="nav-item"
        :class="{ active: isNavActive('home') }"
        href="/index/home"
        @click.prevent="handlePageLink('home')"
      >
        <i class="nav-icon" data-nav-icon="home" aria-hidden="true" v-html="navIconSvg('home')"></i>首页
      </a>
      <a
        class="nav-item"
        :class="{ active: isNavActive('all_invoice', 'all') }"
        href="/index/all"
        data-scope="all"
        @click.prevent="handleScopeClick('all')"
      >
        <i class="nav-icon" data-nav-icon="all" aria-hidden="true" v-html="navIconSvg('all')"></i>全部发票
        <span id="allCount" class="count">{{ allCount }}</span>
      </a>
      <div class="nav-sep" role="separator"></div>
      <a
        class="nav-item"
        :class="{ active: isNavActive('mail') }"
        href="/index/mail"
        @click.prevent="handlePageLink('mail')"
      >
        <i class="nav-icon" data-nav-icon="mail" aria-hidden="true" v-html="navIconSvg('mail')"></i>收票邮箱
      </a>
      <a
        class="nav-item"
        :class="{ active: isNavActive('verify') }"
        href="/index/verify"
        @click.prevent="handlePageLink('verify')"
      >
        <i class="nav-icon" data-nav-icon="verify" aria-hidden="true" v-html="navIconSvg('verify')"></i>发票查验
      </a>
      <a
        class="nav-item"
        :class="{ active: isNavActive('reimburse') }"
        href="/index/reimburse"
        @click.prevent="handlePageLink('reimburse')"
      >
        <i class="nav-icon" data-nav-icon="claim" aria-hidden="true" v-html="navIconSvg('claim')"></i>报销单
        <span id="claimCount" class="count">{{ claimCount }}</span>
      </a>
      <a
        class="nav-item sub"
        :class="{ active: isNavActive('unlinked', 'unlinked') }"
        href="/index/unlinked"
        data-scope="unlinked"
        @click.prevent="handleScopeClick('unlinked')"
      >
        <i class="nav-icon" data-nav-icon="pending" aria-hidden="true" v-html="navIconSvg('pending')"></i>待报销
        <span id="unlinkedCount" class="count">{{ unlinkedCount }}</span>
      </a>
      <a
        class="nav-item sub"
        :class="{ active: isNavActive('linked', 'linked') }"
        href="/index/linked"
        data-scope="linked"
        @click.prevent="handleScopeClick('linked')"
      >
        <i class="nav-icon" data-nav-icon="linked" aria-hidden="true" v-html="navIconSvg('linked')"></i>已关联
        <span id="linkedCount" class="count">{{ linkedCount }}</span>
      </a>
      <a
        id="projectShareNav"
        class="nav-item"
        :class="{ active: isNavActive('projectShare') }"
        href="/index/projectShare"
        @click.prevent="handlePageLink('projectShare')"
      >
        <i class="nav-icon" data-nav-icon="projectShare" aria-hidden="true" v-html="navIconSvg('projectShare')"></i>共享发票
      </a>
      <a
        class="nav-item"
        :class="{ active: isNavActive('trash') }"
        href="/index/trash"
        @click.prevent="handlePageLink('trash')"
      >
        <i class="nav-icon" data-nav-icon="trash" aria-hidden="true" v-html="navIconSvg('trash')"></i>回收站
      </a>
      <a
        class="nav-item"
        :class="{ active: isNavActive('imports') }"
        href="/index/imports"
        @click.prevent="handlePageLink('imports')"
      >
        <i class="nav-icon" data-nav-icon="history" aria-hidden="true" v-html="navIconSvg('history')"></i>导入记录
      </a>
      <div class="nav-sep" role="separator"></div>
      <div class="nav-group-label nav-group-spaced folder-head">自定义文件夹
        <button id="newFolder" type="button" aria-label="新建文件夹" @click="openNewFolder">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
        </button>
      </div>
      <div id="customFolders">
        <div v-for="folder in folders" :key="folder.id" class="folder-row">
          <a
            class="nav-item"
            :class="{ active: isFolderActive(folder.id) }"
            href="/index/all"
            :data-folder="folder.id"
            data-scope="folder"
            @click.prevent="handleScopeClick('folder', folder.id)"
          >
            <i
              class="nav-icon"
              :data-custom-icon="folderIconKey(folder.icon)"
              aria-hidden="true"
              v-html="folderIconSvg(folder.icon)"
            ></i>{{ folder.name }}
            <span class="count">{{ folderInvoiceCount(folder.id) }}</span>
          </a>
          <button
            class="folder-menu"
            type="button"
            :data-folder-menu="folder.id"
            :aria-label="`${folder.name}文件夹操作`"
            @click.stop="openFolderMenu(folder)"
          >
            •••
          </button>
        </div>
      </div>
    </div>
  </aside>
</template>