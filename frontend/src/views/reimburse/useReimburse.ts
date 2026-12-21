// 报销单状态模块：管理归档列表、分页、详情、重命名、追加或移出发票、创建、删除和导出下载逻辑。
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch, type InjectionKey } from 'vue'
import { invoiceApi, type UserInvoice } from '@/api/invoices'

import type { Claim, ClaimGroup, DetailGroup, ReimburseEmitFn, ReimburseProps } from './types'
import {
  claimCategories,
  claimItemRange,
  claimTotal,
  defaultClaimName,
  formatCentsCompact,
  formatClaimDate,
  formatClaimGroup,
  formatShortClaimDate,
  formatYuan,
  parseClaimDay,
  yuanCents,
} from './utils'

const PAGE_SIZE = 10

export function useReimburse(props: ReimburseProps, emit: ReimburseEmitFn) {
  // 报销单列表状态
  const claimPage = ref(1)
  const downloading = ref(new Set<string>())
  const modalOpen = ref(false)
  const claimName = ref('')
  const busy = ref(false)
  const output = ref<HTMLElement | null>(null)
  const nameInput = ref<HTMLInputElement | null>(null)

  // 报销单详情状态
  const detailClaimId = ref<string | null>(null)
  const detailSortOrder = ref<'desc' | 'asc'>('desc')
  const sortMenuOpen = ref(false)
  const groupByCategory = ref(true)
  const collapsedGroups = ref(new Set<string>())
  const renaming = ref(false)
  const renameValue = ref('')
  const renameBusy = ref(false)
  const renameInput = ref<HTMLInputElement | null>(null)
  const removingId = ref('')
  const generating = ref<'' | 'stats' | 'print'>('')

  // 追加发票弹窗
  const appendOpen = ref(false)
  const appendSearch = ref('')
  const appendSelected = ref(new Set<string>())
  const appending = ref(false)

  // 删除报销单确认弹窗
  const deleteOpen = ref(false)
  const deleting = ref(false)

  const selectedIds = computed(() => props.selectedIds)

  const claims = computed<Claim[]>(() => {
    const linked = props.invoices.filter((item) => item.status === 'linked')
    const groups = new Map<string, Claim>()
    for (const item of linked) {
      const id = item.claimId
      if (!id) continue
      let group = groups.get(id)
      if (!group) {
        group = { id, name: item.claim_name || '', created: item.claimed_at || '', items: [] }
        groups.set(id, group)
      }
      group.items.push(item)
    }
    return [...groups.values()].sort((a, b) => String(b.created).localeCompare(String(a.created)))
  })

  const totalClaims = computed(() => claims.value.length)
  const pageCount = computed(() => Math.max(1, Math.ceil(totalClaims.value / PAGE_SIZE)))
  const pageNumbers = computed(() => Array.from({ length: pageCount.value }, (_, index) => index + 1))
  const prevDisabled = computed(() => totalClaims.value === 0 || claimPage.value <= 1)
  const nextDisabled = computed(() => totalClaims.value === 0 || claimPage.value >= pageCount.value)
  const pageClaims = computed(() =>
    claims.value.slice((claimPage.value - 1) * PAGE_SIZE, claimPage.value * PAGE_SIZE),
  )
  const groups = computed<ClaimGroup[]>(() => {
    const result: ClaimGroup[] = []
    for (const claim of pageClaims.value) {
      const label = formatClaimGroup(claim.created)
      const last = result[result.length - 1]
      if (!last || last.label !== label) {
        result.push({ label, claims: [claim] })
      } else {
        last.claims.push(claim)
      }
    }
    return result
  })

  const detailClaim = computed(() => claims.value.find((claim) => claim.id === detailClaimId.value) || null)

  // “添加倒序/添加正序”按发票加入报销单的先后排列；旧数据缺少 linked_at 时退回上传时间。
  const detailRows = computed<UserInvoice[]>(() => {
    const items = [...(detailClaim.value?.items || [])]
    items.sort((a, b) => {
      const keyA = `${a.linked_at || a.uploaded_at || a.claimed_at || ''}#${String(a.claim_seq ?? 0).padStart(6, '0')}#${a.id}`
      const keyB = `${b.linked_at || b.uploaded_at || b.claimed_at || ''}#${String(b.claim_seq ?? 0).padStart(6, '0')}#${b.id}`
      return keyA.localeCompare(keyB)
    })
    return detailSortOrder.value === 'desc' ? items.reverse() : items
  })

  const detailGroups = computed<DetailGroup[]>(() => {
    const map = new Map<string, DetailGroup>()
    for (const row of detailRows.value) {
      const name = String(row.category || '').trim() || '未分类'
      let group = map.get(name)
      if (!group) {
        group = { name, rows: [], cents: 0 }
        map.set(name, group)
      }
      group.rows.push(row)
      group.cents += yuanCents(row.amount)
    }
    return [...map.values()]
  })

  const detailTotalCents = computed(() =>
    detailRows.value.reduce((sum, row) => sum + yuanCents(row.amount), 0),
  )

  const detailDateRange = computed(() => {
    const dates = detailRows.value
      .map((row) => String(row.date || '').trim())
      .filter((date) => parseClaimDay(date))
      .sort()
    if (!dates.length) {
      const fallback = formatShortClaimDate(detailClaim.value?.created) || '日期待补'
      return `${fallback}-${fallback}`
    }
    return `${formatShortClaimDate(dates[0] ?? '')}-${formatShortClaimDate(dates[dates.length - 1] ?? '')}`
  })

  const appendCandidates = computed(() => {
    const keyword = appendSearch.value.trim().toLowerCase()
    return props.invoices
      .filter((item) => item.status === 'unlinked')
      .filter((item) => {
        if (!keyword) return true
        return [item.buyer, item.seller, item.goods, item.category, item.name, item.invoice_number]
          .some((value) => String(value || '').toLowerCase().includes(keyword))
      })
      .sort((a, b) => String(b.uploaded_at || '').localeCompare(String(a.uploaded_at || '')))
  })

  watch(
    () => claims.value.length,
    () => {
      if (claimPage.value > pageCount.value) claimPage.value = pageCount.value
      if (claimPage.value < 1) claimPage.value = 1
    },
  )

  watch(detailClaim, (claim) => {
    if (!claim && detailClaimId.value) {
      detailClaimId.value = null
      closeDetailOverlays()
    }
  })

  watch(
    () => props.active,
    (active) => {
      if (!active) closeDetail()
    },
  )

  function goToPage(target: number) {
    if (!Number.isFinite(target)) return
    claimPage.value = Math.min(Math.max(1, target), pageCount.value)
    output.value?.scrollTo({ top: 0 })
  }

  function closeDetailOverlays() {
    detailSortMenu(false)
    renaming.value = false
    renameValue.value = ''
    sortMenuOpen.value = false
    appendOpen.value = false
    deleteOpen.value = false
    removingId.value = ''
  }

  function closeDetail() {
    detailClaimId.value = null
    closeDetailOverlays()
  }

  function openDetail(claimId: string) {
    if (!claims.value.some((claim) => claim.id === claimId)) return
    detailClaimId.value = claimId
    closeDetailOverlays()
    detailSortOrder.value = 'desc'
    groupByCategory.value = true
    collapsedGroups.value = new Set()
  }

  function onCardClick(claimId: string, event: MouseEvent) {
    if ((event.target as Element | null)?.closest('button, a')) return
    openDetail(claimId)
  }

  function onCardKeydown(claimId: string, event: KeyboardEvent) {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openDetail(claimId)
    }
  }

  function detailSortMenu(open: boolean) {
    sortMenuOpen.value = open
  }

  function setDetailSort(order: 'asc' | 'desc') {
    detailSortOrder.value = order
    sortMenuOpen.value = false
  }

  function toggleDetailGroup(name: string) {
    const next = new Set(collapsedGroups.value)
    if (next.has(name)) next.delete(name)
    else next.add(name)
    collapsedGroups.value = next
  }

  function startRename() {
    if (!detailClaim.value) return
    renameValue.value = detailClaim.value.name || ''
    renaming.value = true
    void nextTick(() => {
      renameInput.value?.focus()
      renameInput.value?.select()
    })
  }

  function cancelRename() {
    if (renameBusy.value) return
    renaming.value = false
    renameValue.value = ''
  }

  async function saveRename() {
    if (renameBusy.value || !renaming.value || !detailClaim.value) return
    const name = renameValue.value.trim()
    if (!name) {
      emit('toast', '请填写报销单名称')
      renameInput.value?.focus()
      return
    }
    if (name === (detailClaim.value.name || '')) {
      cancelRename()
      return
    }
    renameBusy.value = true
    try {
      await invoiceApi.renameClaim(detailClaim.value.id, name)
      renaming.value = false
      renameValue.value = ''
      emit('changed')
      emit('toast', '报销单名称已更新')
    } catch (error) {
      emit('toast', (error as Error).message || '重命名失败')
    } finally {
      renameBusy.value = false
    }
  }

  function openAppend() {
    if (!detailClaim.value) return
    appendSearch.value = ''
    appendSelected.value = new Set()
    appendOpen.value = true
  }

  function closeAppend() {
    if (appending.value) return
    appendOpen.value = false
    appendSearch.value = ''
    appendSelected.value = new Set()
  }

  function toggleAppend(id: string) {
    const next = new Set(appendSelected.value)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    appendSelected.value = next
  }

  function toggleAppendAll() {
    if (!appendCandidates.value.length) return
    const every = appendCandidates.value.every((item) => appendSelected.value.has(item.id))
    appendSelected.value = every ? new Set() : new Set(appendCandidates.value.map((item) => item.id))
  }

  async function confirmAppend() {
    if (!detailClaim.value || appending.value) return
    const ids = [...appendSelected.value]
    if (!ids.length) {
      emit('toast', '请选择要追加的发票')
      return
    }
    appending.value = true
    try {
      await invoiceApi.appendClaim(detailClaim.value.id, ids)
      appendOpen.value = false
      appendSelected.value = new Set()
      appendSearch.value = ''
      emit('changed')
      emit('toast', `已追加 ${ids.length} 张发票`)
    } catch (error) {
      emit('toast', (error as Error).message || '追加发票失败')
    } finally {
      appending.value = false
    }
  }

  async function removeFromClaim(row: UserInvoice) {
    if (!detailClaim.value || removingId.value) return
    removingId.value = row.id
    try {
      await invoiceApi.removeClaimInvoice(detailClaim.value.id, row.id)
      emit('changed')
      emit('toast', `已将「${row.seller || row.name || '发票'}」移出报销单`)
    } catch (error) {
      emit('toast', (error as Error).message || '移出失败')
    } finally {
      removingId.value = ''
    }
  }

  function openDeleteConfirm() {
    if (!detailClaim.value) return
    deleteOpen.value = true
  }

  function closeDeleteConfirm() {
    if (deleting.value) return
    deleteOpen.value = false
  }

  async function confirmDeleteClaim() {
    if (!detailClaim.value || deleting.value) return
    const { id, name, items } = detailClaim.value
    deleting.value = true
    try {
      await invoiceApi.deleteClaim(id)
      deleteOpen.value = false
      detailClaimId.value = null
      closeDetailOverlays()
      emit('changed')
      emit('toast', `已删除报销单「${name || '未命名报销单'}」，${items.length} 张发票已解除关联`)
    } catch (error) {
      emit('toast', (error as Error).message || '删除报销单失败')
    } finally {
      deleting.value = false
    }
  }

  function safeClaimName() {
    return (detailClaim.value?.name || '报销单').replace(/[\\/:*?"<>|]/g, '_')
  }

  async function generateStats() {
    if (!detailClaim.value || generating.value) return
    if (!detailRows.value.length) {
      emit('toast', '报销单中没有可统计的发票')
      return
    }
    generating.value = 'stats'
    try {
      await invoiceApi.exportClaimStats(
        detailClaim.value.id,
        detailSortOrder.value,
        `${safeClaimName()}_报销项目统计表.xlsx`,
      )
      emit('toast', '报销项目统计表已生成')
    } catch (error) {
      emit('toast', (error as Error).message || '生成失败')
    } finally {
      generating.value = ''
    }
  }

  async function generatePrint() {
    if (!detailClaim.value || generating.value) return
    if (!detailRows.value.length) {
      emit('toast', '报销单中没有可打印的发票')
      return
    }
    generating.value = 'print'
    try {
      await invoiceApi.mergeClaimPrint(
        detailClaim.value.id,
        detailSortOrder.value,
        `${safeClaimName()}_发票打印单.pdf`,
      )
      emit('toast', '发票文件打印单已生成')
    } catch (error) {
      emit('toast', (error as Error).message || '生成失败')
    } finally {
      generating.value = ''
    }
  }

  function isDownloading(claimId: string, kind: 'excel' | 'pdf') {
    return downloading.value.has(`${claimId}:${kind}`)
  }

  async function downloadClaimFile(claim: Claim, kind: 'excel' | 'pdf') {
    const ids = claim.items.map((item) => item.id)
    if (!ids.length) {
      emit('toast', '报销单没有可下载的发票')
      return
    }
    const key = `${claim.id}:${kind}`
    if (downloading.value.has(key)) return
    const next = new Set(downloading.value)
    next.add(key)
    downloading.value = next
    try {
      if (kind === 'excel') {
        await invoiceApi.exportExcel(ids)
        emit('toast', 'Excel 已导出')
      } else {
        await invoiceApi.mergePdf(ids)
        emit('toast', 'PDF 已合并下载')
      }
    } catch (error) {
      emit('toast', (error as Error).message || '下载失败')
    } finally {
      const done = new Set(downloading.value)
      done.delete(key)
      downloading.value = done
    }
  }

  function openCreateModal() {
    if (!props.selectedIds.length) return
    claimName.value = defaultClaimName()
    modalOpen.value = true
    void nextTick(() => {
      if (modalOpen.value) nameInput.value?.focus()
    })
  }

  function closeCreateModal() {
    if (busy.value) return
    modalOpen.value = false
    claimName.value = ''
  }

  async function createClaim() {
    if (busy.value) return
    if (!props.selectedIds.length) {
      emit('toast', '请先在发票列表勾选待报销发票')
      return
    }
    const name = claimName.value.trim() || defaultClaimName()
    busy.value = true
    try {
      await invoiceApi.claim(props.selectedIds, name)
      claimName.value = ''
      modalOpen.value = false
      claimPage.value = 1
      emit('created', name)
    } catch (error) {
      emit('toast', (error as Error).message)
    } finally {
      busy.value = false
    }
  }

  function closeTopModal() {
    if (deleteOpen.value) return closeDeleteConfirm()
    if (appendOpen.value) return closeAppend()
    if (renaming.value) return cancelRename()
    if (modalOpen.value) return closeCreateModal()
    if (sortMenuOpen.value) sortMenuOpen.value = false
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') closeTopModal()
  }

  function onDocumentClick(event: MouseEvent) {
    if (!sortMenuOpen.value) return
    const target = event.target as Element | null
    if (!target?.closest('.rb-sort-wrap')) sortMenuOpen.value = false
  }

  onMounted(() => {
    document.addEventListener('keydown', onKeydown)
    document.addEventListener('click', onDocumentClick)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('keydown', onKeydown)
    document.removeEventListener('click', onDocumentClick)
  })

  return {
    claimPage,
    downloading,
    modalOpen,
    claimName,
    busy,
    output,
    nameInput,
    detailClaimId,
    detailSortOrder,
    sortMenuOpen,
    groupByCategory,
    collapsedGroups,
    renaming,
    renameValue,
    renameBusy,
    renameInput,
    removingId,
    generating,
    appendOpen,
    appendSearch,
    appendSelected,
    appending,
    deleteOpen,
    deleting,
    selectedIds,
    claims,
    totalClaims,
    pageCount,
    pageNumbers,
    prevDisabled,
    nextDisabled,
    groups,
    detailClaim,
    detailRows,
    detailGroups,
    detailTotalCents,
    detailDateRange,
    appendCandidates,
    goToPage,
    closeDetail,
    onCardClick,
    onCardKeydown,
    setDetailSort,
    toggleDetailGroup,
    startRename,
    cancelRename,
    saveRename,
    openAppend,
    closeAppend,
    toggleAppend,
    toggleAppendAll,
    confirmAppend,
    removeFromClaim,
    openDeleteConfirm,
    closeDeleteConfirm,
    confirmDeleteClaim,
    generateStats,
    generatePrint,
    isDownloading,
    downloadClaimFile,
    openCreateModal,
    closeCreateModal,
    createClaim,
    formatClaimDate,
    formatClaimGroup,
    formatShortClaimDate,
    formatYuan,
    formatCentsCompact,
    claimItemRange,
    claimTotal,
    claimCategories,
  }
}

export type ReimburseState = ReturnType<typeof useReimburse>

export const reimburseKey: InjectionKey<ReimburseState> = Symbol('reimburse')

export function useReimburseContext(): ReimburseState {
  const state = inject(reimburseKey)
  if (!state) throw new Error('报销单状态未提供')
  return state
}