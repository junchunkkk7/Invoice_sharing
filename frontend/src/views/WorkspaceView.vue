<!-- 工作台入口组件：注入工作台状态并编排页头、主页内容区、各业务页面和全局弹窗。 -->
<script setup lang="ts">
import { provide } from 'vue'
import '../styles/index.css'
import '../styles/shared-invoices.css'
import '../styles/upload.css'
import '../styles/mail.css'
import '../styles/imports.css'
import '../styles/trash.css'
import '../styles/verify.css'
import FolderDialog from './FolderDialog.vue'
import ImportHistoryView from './ImportHistoryView.vue'
import InvoiceLibrary from './InvoiceLibrary.vue'
import MailboxView from './MailboxView.vue'
import PersonalCenter from './PersonalCenter.vue'
import ReimburseView from './ReimburseView.vue'
import ShareDialog from './ShareDialog.vue'
import SharedInvoices from './SharedInvoices.vue'
import TrashView from './TrashView.vue'
import UploadDialog from './UploadDialog.vue'
import VerifyView from './VerifyView.vue'
import WorkspaceHeader from './workspace/WorkspaceHeader.vue'
import WorkspaceHome from './workspace/WorkspaceHome.vue'
import { useWorkspace, workspaceKey } from './workspace/useWorkspace'

const state = useWorkspace()
provide(workspaceKey, state)

const {
  library,
  uploadDialog,
  reimburse,
  shared,
  shareRows,
  categories,
  categoryError,
  personalTab,
  invoices,
  folders,
  selectedIds,
  sidebarOpen,
  addMenuOpen,
  toastMessage,
  toastVisible,
  folderDialog,
  currentPage,
  isWorkspacePage,
  loadCategories,
  showToast,
  handleScopeClick,
  openPersonal,
  published,
  onInvoiceSaved,
  onUploadCompleted,
  onClaimCreated,
  onClaimChanged,
  closeFolderDialog,
  onFolderRename,
  onFolderSaved,
  onFolderDeleted,
} = state
</script>

<template>
  <WorkspaceHeader />

  <main id="workspace" v-show="isWorkspacePage" class="workspace">
    <InvoiceLibrary
      ref="library"
      :categories="categories"
      @share="shareRows = $event"
      @manage-categories="openPersonal('categories')"
    />
  </main>

  <section id="personal" class="simple-page page-view personal-page" :class="{ visible: currentPage === 'personal' }">
    <PersonalCenter
      v-model:tab="personalTab"
      :categories="categories"
      :category-error="categoryError"
      @categories-changed="loadCategories"
      @invoices-changed="library?.changed($event)"
    />
  </section>

  <WorkspaceHome :class="{ visible: currentPage === 'home' }" @start="handleScopeClick('all')" />

  <section class="simple-page page-view" id="mail" :class="{ visible: currentPage === 'mail' }">
    <MailboxView :active="currentPage === 'mail'" @import-attachment="uploadDialog?.open([$event])" />
  </section>

  <section class="simple-page page-view verify-page" id="verify" :class="{ visible: currentPage === 'verify' }">
    <VerifyView />
  </section>

  <ReimburseView
    ref="reimburse"
    :invoices="invoices"
    :active="currentPage === 'reimburse'"
    :selected-ids="selectedIds"
    @created="onClaimCreated"
    @changed="onClaimChanged"
    @toast="showToast"
  />

  <section class="simple-page page-view trash-page" id="trash" :class="{ visible: currentPage === 'trash' }">
    <TrashView :active="currentPage === 'trash'" />
  </section>

  <section class="simple-page page-view" id="imports" :class="{ visible: currentPage === 'imports' }">
    <ImportHistoryView />
  </section>

  <section class="simple-page page-view shared-invoices-page" id="projectShare" :class="{ visible: currentPage === 'projectShare' }">
    <SharedInvoices ref="shared" @share="shareRows = []" @changed="library?.changed($event)" />
  </section>
  <ShareDialog v-if="shareRows" :initial="shareRows" @close="shareRows = undefined" @published="published" />

  <UploadDialog
    ref="uploadDialog"
    :invoices="invoices"
    :categories="categories"
    @saved="onInvoiceSaved"
    @completed="onUploadCompleted"
    @toast="showToast"
  />

  <FolderDialog
    v-if="folderDialog.open"
    :folder="folderDialog.folder"
    :mode="folderDialog.mode"
    :folders="folders"
    @close="closeFolderDialog"
    @rename="onFolderRename"
    @saved="onFolderSaved"
    @deleted="onFolderDeleted"
    @toast="showToast"
  />

  <div class="toast" :class="{ show: toastVisible }" id="toast" role="status" aria-live="polite">{{ toastMessage }}</div>
</template>
