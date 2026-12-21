<!-- 创建报销单弹窗组件：显示已选发票数量、名称输入框，并处理取消和创建提交。 -->
<script setup lang="ts">
import { useReimburseContext } from './useReimburse'

const {
  selectedIds,
  modalOpen,
  claimName,
  busy,
  nameInput,
  createClaim,
  closeCreateModal,
} = useReimburseContext()
</script>

<template>
  <div
    id="claimCreateModal"
    class="rb-modal"
    :hidden="!modalOpen"
    @click.self="closeCreateModal"
  >
    <div class="rb-modal-card" role="dialog" aria-modal="true" aria-labelledby="claimCreateTitle">
      <h2 id="claimCreateTitle">创建报销单</h2>
      <p class="rb-modal-tip">已选择 <b id="claimCreateCount">{{ selectedIds.length }}</b> 张发票，填写名称后归档。</p>
      <input
        id="reimburseName"
        ref="nameInput"
        v-model="claimName"
        maxlength="100"
        aria-label="报销单名称"
        placeholder="例如：差旅报销"
        autocomplete="off"
        :disabled="busy"
        @keydown.enter.prevent="createClaim"
      >
      <div class="rb-modal-actions">
        <button class="rb-modal-cancel" id="cancelClaimCreate" type="button" :disabled="busy" @click="closeCreateModal">取消</button>
        <button class="primary" id="makeReimburse" type="button" :disabled="busy" @click="createClaim">
          {{ busy ? '正在创建…' : '创建报销单' }}
        </button>
      </div>
    </div>
  </div>
</template>