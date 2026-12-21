<!-- 发票库弹窗组件：包含批量重命名、移入回收站确认和本地字段查验结果三个 dialog。 -->
<script setup lang="ts">
import { useLibraryContext } from './useLibrary'

const {
  renameDialog,
  busy,
  renameTemplate,
  renameTemplates,
  selectedRows,
  renameError,
  closeRename,
  renamePreview,
  renameSelected,
  deleteDialog,
  deleteError,
  closeDelete,
  deleteSelected,
  verifyDialog,
  verifyResults,
  verifyPassCount,
  verifyIssueCount,
  closeVerify,
  selection,
} = useLibraryContext()
</script>

<template>
  <dialog ref="renameDialog" class="il-batch-dialog" aria-labelledby="renameTitle" @cancel.prevent="closeRename">
    <header class="il-bd-head">
      <h2 id="renameTitle">批量重命名</h2>
      <button type="button" class="il-bd-close" aria-label="关闭重命名窗口" :disabled="busy" @click="closeRename">×</button>
    </header>
    <div class="il-bd-body">
      <p>为已选 <b>{{ selection.size }}</b> 张发票统一生成新的文件名，原文件扩展名保持不变。</p>
      <label class="il-bd-field">命名格式
        <select v-model="renameTemplate" :disabled="busy">
          <option v-for="[key, label] in renameTemplates" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
      <div class="il-rename-preview">
        <span>重命名预览</span>
        <ul>
          <li v-for="row in selectedRows.slice(0, 3)" :key="row.id">
            <b>{{ renamePreview(row) }}</b>
            <small>原文件：{{ row.name }}</small>
          </li>
        </ul>
        <small v-if="selectedRows.length > 3">其余 {{ selectedRows.length - 3 }} 张按同样格式生成，重名时自动追加序号。</small>
        <small v-else>重名时自动追加序号。</small>
      </div>
      <p v-if="renameError" class="il-bd-error" role="alert">{{ renameError }}</p>
    </div>
    <footer class="il-bd-foot">
      <button type="button" class="il-bd-btn" :disabled="busy" @click="closeRename">取消</button>
      <button type="button" class="il-bd-btn primary" :disabled="busy" @click="renameSelected">{{ busy ? '正在重命名…' : '确认重命名' }}</button>
    </footer>
  </dialog>
  <dialog ref="deleteDialog" class="il-batch-dialog il-confirm-dialog" aria-labelledby="deleteTitle" @cancel.prevent="closeDelete">
    <header class="il-bd-head">
      <h2 id="deleteTitle">删除发票</h2>
      <button type="button" class="il-bd-close" aria-label="关闭删除窗口" :disabled="busy" @click="closeDelete">×</button>
    </header>
    <div class="il-bd-body">
      <p>确定将已选的 <b>{{ selection.size }}</b> 张发票移到回收站吗？删除后可在回收站中恢复。</p>
      <p v-if="deleteError" class="il-bd-error" role="alert">{{ deleteError }}</p>
    </div>
    <footer class="il-bd-foot">
      <button type="button" class="il-bd-btn" :disabled="busy" @click="closeDelete">取消</button>
      <button type="button" class="il-bd-btn danger" :disabled="busy" @click="deleteSelected">{{ busy ? '正在删除…' : '移至回收站' }}</button>
    </footer>
  </dialog>
  <dialog ref="verifyDialog" class="il-batch-dialog il-verify-dialog" aria-labelledby="verifyTitle" @cancel.prevent="closeVerify" @close="verifyResults = []">
    <header class="il-bd-head">
      <h2 id="verifyTitle">发票查验</h2>
      <button type="button" class="il-bd-close" aria-label="关闭查验窗口" @click="closeVerify">×</button>
    </header>
    <div class="il-bd-body">
      <p>已对 <b>{{ verifyResults.length }}</b> 张发票完成本地字段查验：<b class="il-ok">{{ verifyPassCount }}</b> 张未发现异常<template v-if="verifyIssueCount">，<b class="il-warn">{{ verifyIssueCount }}</b> 张需要核对</template>。</p>
      <ul class="il-verify-list">
        <li v-for="item in verifyResults" :key="item.row.id">
          <div><b>{{ item.row.seller }}</b><span><b class="il-verify-amount">¥{{ item.row.amount.toFixed(2) }}</b> · {{ item.row.date }}</span></div>
          <p v-if="!item.issues.length" class="il-ok">✓ 未发现异常</p>
          <ul v-else class="il-verify-issues">
            <li v-for="issue in item.issues" :key="issue">{{ issue }}</li>
          </ul>
        </li>
      </ul>
    </div>
    <footer class="il-bd-foot">
      <button type="button" class="il-bd-btn primary" @click="closeVerify">知道了</button>
    </footer>
  </dialog>
</template>