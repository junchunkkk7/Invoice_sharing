// 报销单工具模块：提供日期解析、金额格式化、默认报销单名称和分页箭头图标常量。
import type { Claim } from './types'

export const CLAIM_ARROW_LEFT =
  '<svg viewBox="64 64 896 896" aria-hidden="true" focusable="false"><path d="M724 218.3V141c0-6.7-7.7-10.4-12.9-6.3L260.3 486.8a31.86 31.86 0 000 50.3l450.8 352.1c5.3 4.1 12.9.4 12.9-6.3v-77.3c0-4.9-2.3-9.6-6.1-12.6l-360-281 360-281.1c3.8-3 6.1-7.7 6.1-12.6z"></path></svg>'
export const CLAIM_ARROW_RIGHT =
  '<svg viewBox="64 64 896 896" aria-hidden="true" focusable="false"><path d="M765.7 486.8L314.9 134.7A7.97 7.97 0 00302 141v77.3c0 4.9 2.3 9.6 6.1 12.6l360 281.1-360 281.1c-3.9 3-6.1 7.7-6.1 12.6V883c0 6.7 7.7 10.4 12.9 6.3l450.8-352.1a31.96 31.96 0 000-50.4z"></path></svg>'

export function parseClaimDay(value: string | undefined) {
  const match = String(value || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (!match) return null
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
}

export function formatClaimDate(value: string | undefined) {
  const day = parseClaimDay(value)
  return day ? `${day.year}年${day.month}月${day.day}日` : '日期待补'
}

export function formatShortClaimDate(value: string | undefined) {
  const day = parseClaimDay(value)
  return day ? `${String(day.year).slice(2)}年${day.month}月${day.day}日` : ''
}

export function formatClaimGroup(value: string | undefined) {
  const day = parseClaimDay(value)
  return day ? `${String(day.year).slice(2)}年${day.month}月归档` : '未归档'
}

export function yuanCents(amount: number | string) {
  return Math.round(Number(amount || 0) * 100)
}

export function formatYuan(amount: number | string) {
  return (yuanCents(amount) / 100).toFixed(2)
}

export function formatCentsTotal(cents: number) {
  return (cents / 100).toFixed(2)
}

export function formatCentsCompact(cents: number) {
  return cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100)
}

export function claimItemRange(claim: Claim) {
  const dates = claim.items
    .map((item) => String(item.date || '').trim())
    .filter((date) => parseClaimDay(date))
    .sort()
  if (!dates.length) {
    const fallback = formatShortClaimDate(claim.created) || '日期待补'
    return `${fallback}-${fallback}`
  }
  const first = dates[0] ?? ''
  const last = dates[dates.length - 1] ?? ''
  return `${formatShortClaimDate(first)}-${formatShortClaimDate(last)}`
}

export function defaultClaimName() {
  const now = new Date()
  return `报销单 ${now.getMonth() + 1}月${now.getDate()}日`
}

export function claimTotal(claim: Claim) {
  return claim.items.reduce((sum, item) => sum + Number(item.amount || 0), 0)
}

export function claimCategories(claim: Claim) {
  const categories = [
    ...new Set(
      claim.items
        .map((item) => String(item.category || '').trim())
        .filter(Boolean),
    ),
  ]
  return categories.length ? categories.join('、') : '未分类'
}