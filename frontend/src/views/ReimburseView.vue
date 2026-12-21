<!-- 报销单入口页面：根据详情状态切换列表或详情，并组织创建、追加和删除弹窗。 -->
<script setup lang="ts">
import { provide } from 'vue'

import ClaimAppendDialog from './reimburse/ClaimAppendDialog.vue'
import ClaimCreateDialog from './reimburse/ClaimCreateDialog.vue'
import ClaimDeleteDialog from './reimburse/ClaimDeleteDialog.vue'
import ClaimDetail from './reimburse/ClaimDetail.vue'
import ClaimList from './reimburse/ClaimList.vue'
import { reimburseKey, useReimburse } from './reimburse/useReimburse'
import type { ReimburseEmitFn, ReimburseProps } from './reimburse/types'

const props = defineProps<ReimburseProps>()
const emit = defineEmits<ReimburseEmitFn>()

const state = useReimburse(props, emit)
provide(reimburseKey, state)

const { detailClaim, totalClaims, openCreateModal, closeCreateModal } = state

defineExpose({ openCreateModal, closeCreateModal })
</script>

<template>
  <section
    id="reimburse"
    class="simple-page page-view reimbursement-screen"
    :class="{ visible: props.active, 'is-empty': totalClaims === 0, 'is-detail': !!detailClaim }"
  >
    <template v-if="!detailClaim">
      <ClaimList />
    </template>
    <template v-else>
      <ClaimDetail />
    </template>

    <ClaimCreateDialog />
    <ClaimAppendDialog />
    <ClaimDeleteDialog />
  </section>
</template>