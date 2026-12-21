<!-- 管理后台确认弹窗组件：展示操作确认文案、必填原因输入框和错误提示并执行确认回调。 -->
<script setup lang="ts">
import { useAdmin } from './useAdmin'

const {
  actionDialog,
  dialogState,
  dialogReason,
  dialogReasonError,
  closeDialog,
  confirmDialog,
} = useAdmin()
</script>

<template>
  <dialog ref="actionDialog" class="ad-dialog" aria-labelledby="adDialogTitle" @cancel.prevent="closeDialog">
    <template v-if="dialogState">
      <h2 id="adDialogTitle">{{ dialogState.title }}</h2>
      <p v-if="dialogState.lead" class="ad-dialog-lead">{{ dialogState.lead }}</p>
      <p class="ad-dialog-msg">{{ dialogState.message }}</p>
      <label v-if="dialogState.needReason" class="ad-reason-field">
        <span>{{ dialogState.reasonLabel || '原因' }}</span>
        <textarea v-model="dialogReason" :placeholder="dialogState.reasonPlaceholder || '请填写原因（必填）'" rows="3" @input="dialogReasonError = ''"></textarea>
        <small v-if="dialogReasonError" class="ad-field-error" role="alert">{{ dialogReasonError }}</small>
      </label>
      <footer>
        <button type="button" class="ad-btn" @click="closeDialog">取消</button>
        <button type="button" class="ad-btn" :class="dialogState.tone === 'danger' ? 'is-danger-solid' : 'is-primary'" @click="confirmDialog">{{ dialogState.confirmText }}</button>
      </footer>
    </template>
  </dialog>
</template>