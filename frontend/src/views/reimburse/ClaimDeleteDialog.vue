<!-- 删除报销单确认弹窗组件：说明删除后发票解除关联，并提供取消与确认删除操作。 -->
<script setup lang="ts">
import { useReimburseContext } from './useReimburse'

const {
  detailClaim,
  deleteOpen,
  deleting,
  closeDeleteConfirm,
  confirmDeleteClaim,
} = useReimburseContext()
</script>

<template>
  <div
    id="claimDeleteModal"
    class="rb-modal"
    :hidden="!deleteOpen"
    @click.self="closeDeleteConfirm"
  >
    <div class="rb-modal-card" role="alertdialog" aria-modal="true" aria-labelledby="claimDeleteTitle">
      <h2 id="claimDeleteTitle">删除报销单</h2>
      <p class="rb-modal-tip">
        确定删除「<b>{{ detailClaim?.name || '未命名报销单' }}</b>」吗？报销单内的
        <b>{{ detailClaim?.items.length || 0 }}</b> 张发票会解除关联并回到待报销，发票原件不会被删除。
      </p>
      <div class="rb-modal-actions">
        <button class="rb-modal-cancel" id="cancelDeleteClaim" type="button" :disabled="deleting" @click="closeDeleteConfirm">取消</button>
        <button
          class="rb-modal-danger"
          id="confirmDeleteClaim"
          type="button"
          :disabled="deleting"
          @click="confirmDeleteClaim"
        >{{ deleting ? '正在删除…' : '删除报销单' }}</button>
      </div>
    </div>
  </div>
</template>