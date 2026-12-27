<!-- 管理后台确认弹窗组件：展示操作确认文案、用户选择、金额/积分输入、必填原因输入框和错误提示并执行确认回调。 -->
<script setup lang="ts">
import { useAdmin } from './useAdmin'

const {
  actionDialog,
  dialogState,
  dialogReason,
  dialogReasonError,
  dialogAmount,
  dialogAmountError,
  dialogUserId,
  dialogUserIdError,
  activeUsers,
  closeDialog,
  confirmDialog,
} = useAdmin()
</script>

<template>
  <dialog ref="actionDialog" class="ad-dialog" aria-labelledby="adDialogTitle" @cancel.prevent="closeDialog">
    <template v-if="dialogState">
      <h2 id="adDialogTitle">{{ dialogState.title }}</h2>
      <p v-if="dialogState.lead" class="ad-dialog-lead">{{ dialogState.lead }}</p>
      <p v-if="dialogState.message" class="ad-dialog-msg">{{ dialogState.message }}</p>
      <label v-if="dialogState.showUserSelect" class="ad-reason-field">
        <span>{{ dialogState.userLabel || '选择用户' }}</span>
        <select v-model="dialogUserId" @change="dialogUserIdError = ''">
          <option :value="null" disabled>请选择正常状态的普通用户</option>
          <option v-for="user in activeUsers" :key="user.id" :value="user.id">{{ user.name }}（{{ user.username }}）</option>
        </select>
        <small v-if="dialogUserIdError" class="ad-field-error" role="alert">{{ dialogUserIdError }}</small>
      </label>
      <label v-if="dialogState.showAmount" class="ad-reason-field">
        <span>{{ dialogState.amountLabel || '审核金额' }}</span>
        <input v-model="dialogAmount" type="number" min="0" step="0.01"
          :placeholder="dialogState.amountPlaceholder || '留空则保留原金额'" @input="dialogAmountError = ''">
        <small v-if="dialogAmountError" class="ad-field-error" role="alert">{{ dialogAmountError }}</small>
      </label>
      <label v-if="dialogState.grantAmount" class="ad-reason-field">
        <span>{{ dialogState.amountLabel || '积分' }}</span>
        <input v-model="dialogAmount" type="number" step="1"
          :placeholder="dialogState.amountPlaceholder || '正整数增加，负整数减少'" @input="dialogAmountError = ''">
        <small v-if="dialogAmountError" class="ad-field-error" role="alert">{{ dialogAmountError }}</small>
      </label>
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