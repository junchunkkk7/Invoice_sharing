<!-- 工作台首页组件：展示产品介绍、开始使用按钮和功能亮点。 -->
<script setup lang="ts">
defineEmits<{ start: [] }>()
</script>

<template>
  <section class="marketing page-view" id="home">
    <div class="hero">
      <div class="hero-copy">
        <div class="eyebrow">SMART INVOICE ASSISTANT</div>
        <h1><em>整理发票用</em>水果票票<br><em>智能高效</em>更轻松</h1>
        <p>在本地演示发票字段校对、文件夹整理与报销归档；不会连接真实邮箱或税务查验服务。</p>
        <button class="primary" data-back @click="$emit('start')">开始使用</button>
      </div>
      <div class="hero-visual">
        <div class="fruit">🍊</div>
        <div class="receipt">电子发票
          <hr>
          开票日期：2026-05-05
          <hr>
          价税合计 ¥295.00
        </div>
        <span>✦</span>
      </div>
    </div>
    <div class="feature-strip"><b>字段校对</b><span>识别发票后，核对字段并保存</span><b>轻松整理</b><span>搜索、分类、文件夹和批量工具</span><b>安全收纳</b><span>报销记录保存在个人账户</span></div>
  </section>
</template>