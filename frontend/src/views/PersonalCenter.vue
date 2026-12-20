<script setup lang="ts">
import { computed, ref } from 'vue'
import { invoiceApi, type InvoiceCategory } from '@/api/invoices'

const props = defineProps<{ categories: InvoiceCategory[]; categoryError: string }>()
const tab = defineModel<'import' | 'categories' | 'security'>('tab', { required: true })
const emit = defineEmits<{ categoriesChanged: []; invoicesChanged: [message: string] }>()
const editor = ref<HTMLDialogElement>()
const editing = ref<InvoiceCategory>()
const deleting = ref(false)
const name = ref('')
const rule = ref('')
const dialogError = ref('')
const saving = ref(false)
const deduplicating = ref(false)
const importResult = ref('')
const importError = ref('')
const systemCategories = computed(() => props.categories.filter(category => category.system))
const customCategories = computed(() => props.categories.filter(category => !category.system))

function openEditor(category?: InvoiceCategory, remove = false) {
  editing.value = category
  deleting.value = remove
  name.value = category?.name ?? ''
  rule.value = category?.rule ?? ''
  dialogError.value = ''
  editor.value?.showModal()
}

function closeEditor() {
  if (!saving.value) editor.value?.close()
}

async function saveCategory() {
  if (saving.value) return
  saving.value = true
  dialogError.value = ''
  try {
    if (deleting.value && editing.value?.id) await invoiceApi.deleteCategory(editing.value.id)
    else await invoiceApi.saveCategory(name.value.trim(), rule.value.trim(), editing.value?.id ?? undefined)
    editor.value?.close()
    emit('categoriesChanged')
    emit('invoicesChanged', deleting.value ? '已删除分类' : '已保存分类')
  } catch (error) {
    dialogError.value = (error as Error).message
  } finally {
    saving.value = false
  }
}

async function deduplicate() {
  if (deduplicating.value) return
  deduplicating.value = true
  importError.value = ''
  importResult.value = ''
  try {
    const { removed } = await invoiceApi.deduplicate()
    importResult.value = removed ? `已将 ${removed} 张重复发票移至回收站。` : '未发现可移除的重复发票。'
    if (removed) emit('invoicesChanged', importResult.value)
  } catch (error) {
    importError.value = (error as Error).message
  } finally {
    deduplicating.value = false
  }
}
</script>

<template>
  <div class="pc-heading">
    <h1>个人中心</h1>
    <a href="/index/all">返回发票库</a>
  </div>
  <nav class="pc-nav" aria-label="个人中心设置">
    <button type="button" :aria-current="tab === 'import' ? 'page' : undefined" @click="tab = 'import'">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m-5 5 5-5 5 5M4 15v5h16v-5"/></svg>导入设置
    </button>
    <button type="button" :aria-current="tab === 'categories' ? 'page' : undefined" @click="tab = 'categories'">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h8l10 10-7 7L3 10z"/><circle cx="7.5" cy="8" r=".8"/></svg>分类管理
    </button>
    <button type="button" :aria-current="tab === 'security' ? 'page' : undefined" @click="tab = 'security'">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>账号安全
    </button>
  </nav>

  <section v-if="tab === 'import'" class="pc-card pc-import" aria-labelledby="import-dedup-heading">
    <div>
      <h2 id="import-dedup-heading">重复发票</h2>
      <p>移除的发票可在回收站恢复。</p>
      <p v-if="importError" class="pc-error" role="alert">{{ importError }}</p>
      <p v-if="importResult" class="pc-result" role="status">{{ importResult }}</p>
    </div>
    <button type="button" class="pc-primary" :disabled="deduplicating" @click="deduplicate">
      {{ deduplicating ? '正在去重…' : '一键去重' }}
    </button>
  </section>

  <section v-else-if="tab === 'categories'" class="pc-card" aria-labelledby="category-heading">
    <div class="pc-section-heading">
      <h2 id="category-heading">发票分类</h2>
      <button type="button" class="pc-primary" :disabled="!!categoryError" @click="openEditor()">＋ 新建分类</button>
    </div>
    <div v-if="categoryError" class="pc-section-heading" role="alert">
      <span class="pc-error">{{ categoryError }}</span>
      <button type="button" @click="emit('categoriesChanged')">重试</button>
    </div>
    <div v-if="systemCategories.length" class="pc-category-group">
      <h3>系统分类</h3>
      <ul class="pc-system-list">
        <li v-for="category in systemCategories" :key="category.name">{{ category.name }}</li>
      </ul>
    </div>
    <div v-if="customCategories.length" class="pc-category-group">
      <h3>自定义分类</h3>
      <ul class="pc-category-list">
      <li v-for="category in customCategories" :key="category.id!">
        <div>
          <strong>{{ category.name }}</strong>
          <small v-if="category.rule">{{ category.rule }}</small>
        </div>
        <div class="pc-category-actions">
          <button type="button" :aria-label="`编辑分类 ${category.name}`" @click="openEditor(category)">编辑</button>
          <button type="button" :aria-label="`删除分类 ${category.name}`" @click="openEditor(category, true)">删除</button>
        </div>
      </li>
      </ul>
    </div>
  </section>

  <section v-else class="pc-card pc-security" aria-labelledby="security-heading">
    <div class="pc-section-heading">
      <h2 id="security-heading">修改密码</h2>
    </div>
    <form class="pc-password-form" action="/change-password" method="post">
      <label>原密码
        <input type="password" name="old_password" autocomplete="current-password" required>
      </label>
      <label>新密码
        <input type="password" name="new_password" autocomplete="new-password" minlength="8" maxlength="64" required>
      </label>
      <label>确认新密码
        <input type="password" name="new_password2" autocomplete="new-password" minlength="8" maxlength="64" required>
      </label>
      <p>新密码长度需为 8-64 位，修改成功后需要重新登录。</p>
      <button class="pc-primary" type="submit">确认修改</button>
    </form>
  </section>

  <dialog ref="editor" class="pc-dialog" aria-labelledby="pc-dialog-title" @cancel.prevent="closeEditor">
    <form @submit.prevent="saveCategory">
      <div class="pc-dialog-header">
        <h2 id="pc-dialog-title">{{ deleting ? '删除分类' : editing ? '编辑分类' : '新建分类' }}</h2>
        <button type="button" aria-label="关闭" :disabled="saving" @click="closeEditor">×</button>
      </div>
      <p v-if="deleting">删除「{{ editing?.name }}」后，已使用此分类的发票会保留原分类名称。</p>
      <template v-else>
        <label>分类名称<input v-model="name" placeholder="请输入分类名称" required maxlength="80" autofocus></label>
        <label>分类规则
          <input v-model="rule" placeholder="选填，关键词用逗号隔开" maxlength="200">
        </label>
      </template>
      <p v-if="dialogError" class="pc-error" role="alert">{{ dialogError }}</p>
      <div class="pc-dialog-actions">
        <button type="button" :disabled="saving" @click="closeEditor">取消</button>
        <button class="pc-primary" :disabled="saving || (!deleting && !name.trim())">{{ deleting ? '删除分类' : '确认' }}</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.pc-heading, .pc-section-heading, .pc-category-list li, .pc-dialog-header, .pc-dialog-actions {
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
}
.pc-heading { margin: 0 0 22px; }
.pc-heading h1, h2 { margin: 0; color: #263142; }
.pc-heading a { color: #a94a1c; font-size: 14px; white-space: nowrap; }
.pc-nav { display: flex; gap: 24px; border-bottom: 1px solid #dbe0e8; margin-bottom: 16px; }
.pc-nav button {
  display: flex; align-items: center; gap: 8px; padding: 12px 4px;
  background: transparent; border: 0; border-bottom: 3px solid transparent; color: #576477;
}
.pc-nav button[aria-current] { border-bottom-color: var(--orange); color: #263142; font-weight: 650; }
.pc-nav svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.65; stroke-linejoin: round; stroke-linecap: round; }
.pc-card { background: #fff; border: 1px solid #e2e6ec; border-radius: 12px; }
.pc-section-heading, .pc-import { padding: 22px clamp(14px, 3vw, 30px); }
.pc-card h2, .pc-dialog h2 { font-size: 19px; }
.pc-import { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.pc-import p, .pc-dialog p { margin: 8px 0 0; font-size: 14px; line-height: 1.65; color: #526072; }
.pc-password-form { display: grid; gap: 14px; max-width: 420px; padding: 16px clamp(14px, 3vw, 30px) 24px; }
.pc-password-form label { display: grid; gap: 6px; font-size: 14px; font-weight: 600; color: #263142; }
.pc-password-form input {
  width: 100%; padding: 10px 12px; border: 1px solid #cbd3df;
  border-radius: 8px; font: inherit; font-weight: 400;
}
.pc-password-form p { margin: 0; font-size: 13px; line-height: 1.6; color: #526072; }
.pc-password-form button { justify-self: start; }
.pc-category-group { padding: 16px clamp(14px, 3vw, 30px); border-top: 1px solid #edf0f4; }
.pc-category-group h3 { margin: 0 0 10px; font-size: 13px; font-weight: 650; color: #626e7d; }
.pc-category-list, .pc-system-list { margin: 0; padding: 0; list-style: none; }
.pc-system-list { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
.pc-system-list li { padding: 9px 10px; border-radius: 7px; background: #f3f5f7; color: #324055; text-align: center; }
.pc-category-list li { min-height: 48px; padding: 9px 0; border-top: 1px solid #edf0f4; }
.pc-category-list strong { color: #263142; overflow-wrap: anywhere; }
.pc-category-list small { display: block; color: #526072; margin-top: 4px; overflow-wrap: anywhere; }
.pc-category-actions { display: flex; gap: 6px; flex-shrink: 0; }
.pc-category-actions button, .pc-dialog-header button {
  background: transparent; border: 0; padding: 5px 8px; color: #8f421f;
}
.pc-primary, .pc-dialog-actions button, .pc-section-heading button { border-radius: 8px; padding: 9px 14px; white-space: nowrap; }
button.pc-primary { border: 1px solid #b64a20; background: #b64a20; color: white; font-weight: 650; }
button:disabled { cursor: default; opacity: .55; }
button:focus-visible, a:focus-visible, input:focus-visible { outline: 2px solid #b64a20; outline-offset: 3px; }
.pc-error, .pc-import p.pc-error, .pc-dialog p.pc-error { color: #b22c20; }
.pc-import p.pc-result { color: #166546; }
.pc-dialog {
  width: min(480px, calc(100% - 28px)); padding: 25px; border: 1px solid #dbe0e8;
  border-radius: 15px; background: white; color: #263142; box-shadow: 0 20px 60px #1f293733;
}
.pc-dialog::backdrop { background: #17213366; }
.pc-dialog-header button { color: #526072; font-size: 22px; line-height: 1; }
.pc-dialog label { display: block; margin: 19px 0 0; font-weight: 600; }
.pc-dialog input {
  display: block; width: 100%; margin-top: 7px; padding: 10px 12px;
  border: 1px solid #cbd3df; border-radius: 8px; font: inherit; font-weight: 400;
}
.pc-dialog-actions { margin-top: 22px; justify-content: flex-end; }
.pc-dialog-actions button:not(.pc-primary) { background: white; border: 1px solid #cbd3df; }
@media (max-width: 560px) {
  .pc-import { flex-wrap: wrap; }
  .pc-system-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pc-dialog { padding: 18px; }
}
</style>
