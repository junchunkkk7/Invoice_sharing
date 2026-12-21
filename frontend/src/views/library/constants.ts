// 发票库常量模块：集中维护排序选项、筛选周期、筛选项、字段选项和批量重命名模板。

export const sorts = [
  ['import_desc', '导入时间-从新到旧'], ['date_desc', '开票时间-从新到旧'],
  ['import_asc', '导入时间-从旧到新'], ['date_asc', '开票时间-从旧到新'],
] as const

export const periods = [[1, '最近一个月'], [3, '最近三个月'], [6, '最近半年'], [12, '最近一年']] as const

export const choices = [
  { key: 'invoice_type', title: '发票类型', values: [['', '全部'], ['专票', '专票'], ['普票', '普票']] },
  { key: 'status', title: '是否关联报销单', values: [['', '全部'], ['linked', '是'], ['unlinked', '否']] },
] as const

export const selects = [['seller', '销售方'], ['buyer', '购买方'], ['category', '分类']] as const

export const renameTemplates = [
  ['date_seller_amount', '日期_销售方_金额'],
  ['seller_date_amount', '销售方_日期_金额'],
  ['number_seller', '发票号码_销售方'],
  ['category_date_amount', '分类_日期_金额'],
] as const

export function emptyFilters() {
  return {
    invoice_type: '',
    status: '',
    buyer: '',
    seller: '',
    category: '',
    min_amount: '',
    max_amount: '',
    start_date: '',
    end_date: '',
  }
}