// 管理后台静态数据模块：集中放置导航、分区文案、图标路径与状态样式（列表数据全部来自后端接口）。
import type {
  ApplicationStatus,
  InvoiceStatus,
  NavItem,
  PointsType,
  SectionId,
  SectionMeta,
  UserStatus,
} from './types'

export const navItems: NavItem[] = [
  { id: 'dashboard', label: '工作台', icon: 'dashboard' },
  { id: 'applications', label: '账号审批', icon: 'applications' },
  { id: 'users', label: '用户管理', icon: 'users' },
  { id: 'invoices', label: '发票管理', icon: 'invoices' },
  { id: 'recharges', label: '充值记录', icon: 'recharges' },
  { id: 'ledger', label: '积分流水', icon: 'ledger' },
  { id: 'logs', label: '审计日志', icon: 'logs' },
]

// 每个侧边栏分区对应一个独立地址：路由、菜单和页面标题共用这份映射，避免多处各写一套。
export const sectionPaths: Record<SectionId, string> = {
  dashboard: '/admin/dashboard',
  applications: '/admin/applications',
  users: '/admin/users',
  invoices: '/admin/invoices',
  recharges: '/admin/recharges',
  ledger: '/admin/ledger',
  logs: '/admin/logs',
}

export const adminSections = navItems.map((item) => item.id)

export const sectionMetaMap: Record<SectionId, SectionMeta> = {
  dashboard: { title: '工作台', desc: '查看待处理事项和系统概况，快速进入各项管理功能。' },
  applications: { title: '账号审批', desc: '审批用户提交的账号开通申请，通过后申请人即可登录票夹。' },
  users: { title: '用户管理', desc: '查看站内账号，可停用或重新启用普通用户。' },
  invoices: { title: '发票管理', desc: '审核用户上传的发票，可驳回、下架或恢复发票。' },
  recharges: { title: '充值记录', desc: '查看用户的积分充值记录与对应应付金额。' },
  ledger: { title: '积分流水', desc: '查看全部积分变动，包括充值、兑换、共享结算、管理员赠送与赠送撤销。' },
  logs: { title: '审计日志', desc: '记录管理员的关键操作，便于追溯。' },
}

export const iconPaths: Record<string, string> = {
  dashboard: '<rect x="3.5" y="3.5" width="7.2" height="17" rx="2.2" fill="currentColor" fill-opacity=".14"/><rect x="13.3" y="3.5" width="7.2" height="7.4" rx="2.2" fill="currentColor" fill-opacity=".14"/><rect x="13.3" y="13.1" width="7.2" height="7.4" rx="2.2" fill="currentColor" fill-opacity=".14"/>',
  applications: '<circle cx="9.3" cy="7.8" r="3.3" fill="currentColor" fill-opacity=".14"/><path d="M2.8 19.8c.5-3.3 2.9-5.4 6.5-5.4 1.2 0 2.3.3 3.3.7"/><circle cx="17.6" cy="17.2" r="4.1" fill="currentColor" fill-opacity=".14"/><path d="m15.8 17.2 1.2 1.3 2.4-2.7"/>',
  users: '<circle cx="9.2" cy="8.1" r="3.2" fill="currentColor" fill-opacity=".14"/><path d="M3.4 19.2c.5-3.1 2.8-5 5.8-5s5.3 1.9 5.8 5"/><path d="M15.4 5.2a2.9 2.9 0 0 1 0 5.7"/><path d="M17 14.2c2 .6 3.3 2.1 3.8 4.2"/>',
  invoices: '<path d="M6.2 3.6h7.6l4.1 4.1v11.9a.9.9 0 0 1-.9.9H6.2a.9.9 0 0 1-.9-.9V4.5a.9.9 0 0 1 .9-.9z" fill="currentColor" fill-opacity=".14"/><path d="M13.8 3.6v4.1h4.1"/><path d="M8.4 12h7M8.4 15.2h7M8.4 18.1h4"/>',
  recharges: '<rect x="3.2" y="6" width="17.6" height="12" rx="2.4" fill="currentColor" fill-opacity=".12"/><path d="M3.6 9.5h16.8M7 14h4"/>',
  ledger: '<rect x="4" y="3.5" width="16" height="17" rx="2" fill="currentColor" fill-opacity=".12"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  logs: '<circle cx="12" cy="12" r="8.4" fill="currentColor" fill-opacity=".12" stroke="none"/><path d="M3.6 12a8.4 8.4 0 1 0 2.4-5.9L3.6 8.4"/><path d="M3.6 3.9v4.5h4.5"/><path d="M12 7.6v4.8l3.1 1.8"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  refresh: '<path d="M20 10a8 8 0 1 0-1 6M20 4v6h-6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1.2" fill="currentColor" fill-opacity=".14"/><path d="M5 12v7.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V12M12 8v12.5"/><path d="M12 8c-1.2-3.2-5.4-3.6-5.4-.9 0 1.1 1 1.9 2.6 1.9H12zM12 8c1.2-3.2 5.4-3.6 5.4-.9 0 1.1-1 1.9-2.6 1.9H12z"/>',
}

export function icon(name: string) {
  const paths = iconPaths[name] ?? iconPaths.dashboard
  return `<svg class="ad-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${paths}</svg>`
}

export const applicationStatusMeta: Record<ApplicationStatus, { label: string; tone: string }> = {
  PENDING: { label: '待审批', tone: 'amber' },
  APPROVED: { label: '已通过', tone: 'green' },
  REJECTED: { label: '已拒绝', tone: 'red' },
}

export const userStatusMeta: Record<UserStatus, { label: string; tone: string }> = {
  ACTIVE: { label: '正常', tone: 'green' },
  PENDING: { label: '待审批', tone: 'amber' },
  DISABLED: { label: '已停用', tone: 'red' },
}

export const invoiceStatusMeta: Record<InvoiceStatus, { label: string; tone: string }> = {
  PENDING: { label: '待审核', tone: 'amber' },
  APPROVED: { label: '已通过', tone: 'green' },
  REJECTED: { label: '已驳回', tone: 'red' },
  USED: { label: '已被使用', tone: 'gray' },
  REMOVED: { label: '已下架', tone: 'gray' },
}

export const pointsTypeMeta: Record<PointsType, { label: string; tone: string }> = {
  RECHARGE: { label: '充值', tone: 'green' },
  REDEEM: { label: '兑换人民币', tone: 'orange' },
  SHARE: { label: '共享扣分', tone: 'blue' },
  SHARE_REFUND: { label: '取消共享退分', tone: 'gray' },
  USE_SHARE: { label: '使用共享发票', tone: 'blue' },
  SHARE_EARN: { label: '共享收益 70%', tone: 'green' },
  PLATFORM: { label: '平台分成 30%', tone: 'violet' },
  ADJUST: { label: '手动调整', tone: 'violet' },
  ADMIN_GRANT: { label: '管理员赠送', tone: 'green' },
  ADMIN_GRANT_REVOKE: { label: '赠送撤销', tone: 'gray' },
}

export const rmb = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })