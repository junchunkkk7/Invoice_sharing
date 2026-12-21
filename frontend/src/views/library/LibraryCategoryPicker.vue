<!-- 发票分类选择器组件：使用浏览器 popover 展示可搜索的分类选项和管理分类入口。 -->
<script setup lang="ts">
import { useLibraryContext } from './useLibrary'

const emit = defineEmits<{ manageCategories: [] }>()

const {
  categoryPicker,
  categorySearch,
  categoryQuery,
  filteredCategories,
  categoryBusy,
  categoryRow,
  categoryToggle,
  setCategory,
} = useLibraryContext()
</script>

<template>
  <div id="il-category-picker" ref="categoryPicker" class="il-category-picker" popover="auto" @toggle="categoryToggle">
    <input ref="categorySearch" v-model="categoryQuery" type="search" placeholder="搜索分类" aria-label="搜索分类">
    <div class="il-category-options" role="group" aria-label="选择发票分类">
      <button v-for="category in filteredCategories" :key="category" type="button" :disabled="categoryBusy"
        :aria-pressed="category === categoryRow?.category" @click="setCategory(category)">
        {{ category }}<span v-if="category === categoryRow?.category" aria-hidden="true">✓</span>
      </button>
      <p v-if="!filteredCategories.length">没有匹配的分类</p>
    </div>
    <button type="button" class="il-category-manage" @click="categoryPicker?.hidePopover(); emit('manageCategories')">管理分类</button>
  </div>
</template>