<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useResumeStore } from '@/stores/resume'

const router = useRouter()
const resumeStore = useResumeStore()

// 颜色统计
const colorStats = computed(() => {
  const skills = resumeStore.skills
  return {
    red: skills.filter(s => s.mastery < 60).length,
    yellow: skills.filter(s => s.mastery >= 60 && s.mastery < 80).length,
    green: skills.filter(s => s.mastery >= 80).length
  }
})

// 重新面试
const restartInterview = (skill) => {
  resumeStore.interviewType = 'skill'
  resumeStore.currentInterviewName = skill.name
  router.push('/interview')
}

// 返回简历结果页
const goBack = () => {
  router.push('/resume-result')
}

// 技能颜色样式
const getSkillStyle = (color) => {
  const colors = {
    red: { bg: '#fef0f0', border: '#f56c6c', text: '#f56c6c' },
    yellow: { bg: '#fdf6ec', border: '#e6a23c', text: '#e6a23c' },
    green: { bg: '#f0f9eb', border: '#67c23a', text: '#67c23a' }
  }
  return colors[color] || colors.red
}

// 模拟柱状图数据
const chartData = computed(() => {
  return resumeStore.skills.map(skill => ({
    name: skill.name,
    value: skill.mastery || 0,
    color: skill.color || 'red'
  }))
})
</script>

<template>
  <div class="dashboard-container">
    <!-- 顶部 -->
    <div class="top-bar">
      <el-button @click="goBack">
        <el-icon><ArrowLeft /></el-icon>
        返回
      </el-button>
      <h1 class="page-title">能力评估仪表盘</h1>
      <div></div>
    </div>

    <!-- 总览卡片 -->
    <div class="overview-cards">
      <div class="overview-card total">
        <div class="card-icon">
          <el-icon :size="40"><DataAnalysis /></el-icon>
        </div>
        <div class="card-content">
          <span class="card-label">总掌握度</span>
          <span class="card-value">{{ resumeStore.totalMastery }}分</span>
        </div>
        <div class="card-progress">
          <el-progress
            :percentage="resumeStore.totalMastery"
            :stroke-width="12"
            :color="resumeStore.totalMastery >= 80 ? '#67c23a' : resumeStore.totalMastery >= 60 ? '#e6a23c' : '#f56c6c'"
          />
        </div>
      </div>

      <div class="overview-card red">
        <div class="card-icon">
          <el-icon :size="32"><Warning /></el-icon>
        </div>
        <div class="card-content">
          <span class="card-label">待加强 (0-59)</span>
          <span class="card-value">{{ colorStats.red }}</span>
        </div>
      </div>

      <div class="overview-card yellow">
        <div class="card-icon">
          <el-icon :size="32"><Sunny /></el-icon>
        </div>
        <div class="card-content">
          <span class="card-label">良好 (60-79)</span>
          <span class="card-value">{{ colorStats.yellow }}</span>
        </div>
      </div>

      <div class="overview-card green">
        <div class="card-icon">
          <el-icon :size="32"><CircleCheck /></el-icon>
        </div>
        <div class="card-content">
          <span class="card-label">优秀 (80-100)</span>
          <span class="card-value">{{ colorStats.green }}</span>
        </div>
      </div>
    </div>

    <!-- 图表区域 -->
    <div class="chart-section">
      <div class="section-card">
        <h2 class="section-title">技能掌握度分布</h2>
        <div class="bar-chart">
          <div
            v-for="item in chartData"
            :key="item.name"
            class="bar-item"
          >
            <div class="bar-wrapper">
              <div
                class="bar"
                :style="{
                  height: item.value + '%',
                  backgroundColor: item.color === 'green' ? '#67c23a' : item.color === 'yellow' ? '#e6a23c' : '#f56c6c'
                }"
              >
                <span class="bar-value">{{ item.value }}分</span>
              </div>
            </div>
            <span class="bar-label">{{ item.name }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 技能分组 -->
    <div class="skills-section">
      <!-- 红色技能 -->
      <div v-if="colorStats.red > 0" class="skill-group red">
        <h3 class="group-title">
          <el-icon><Warning /></el-icon>
          需要加强 - {{ colorStats.red }} 项
        </h3>
        <div class="skill-grid">
          <div
            v-for="skill in resumeStore.skillsByColor.red"
            :key="skill.name"
            class="skill-chip"
            :style="getSkillStyle('red')"
          >
            <span class="chip-name">{{ skill.name }}</span>
            <span class="chip-value">{{ skill.mastery || 0 }}分</span>
            <el-button size="small" type="danger" @click="restartInterview(skill)">
              重测
            </el-button>
          </div>
        </div>
      </div>

      <!-- 黄色技能 -->
      <div v-if="colorStats.yellow > 0" class="skill-group yellow">
        <h3 class="group-title">
          <el-icon><Sunny /></el-icon>
          良好掌握 - {{ colorStats.yellow }} 项
        </h3>
        <div class="skill-grid">
          <div
            v-for="skill in resumeStore.skillsByColor.yellow"
            :key="skill.name"
            class="skill-chip"
            :style="getSkillStyle('yellow')"
          >
            <span class="chip-name">{{ skill.name }}</span>
            <span class="chip-value">{{ skill.mastery || 0 }}分</span>
            <el-button size="small" type="warning" @click="restartInterview(skill)">
              重测
            </el-button>
          </div>
        </div>
      </div>

      <!-- 绿色技能 -->
      <div v-if="colorStats.green > 0" class="skill-group green">
        <h3 class="group-title">
          <el-icon><CircleCheck /></el-icon>
          优秀掌握 - {{ colorStats.green }} 项
        </h3>
        <div class="skill-grid">
          <div
            v-for="skill in resumeStore.skillsByColor.green"
            :key="skill.name"
            class="skill-chip"
            :style="getSkillStyle('green')"
          >
            <span class="chip-name">{{ skill.name }}</span>
            <span class="chip-value">{{ skill.mastery || 0 }}分</span>
            <el-button size="small" type="success" @click="restartInterview(skill)">
              重测
            </el-button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dashboard-container {
  min-height: 100vh;
  padding: 24px;
}

.top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.page-title {
  font-size: 24px;
  font-weight: 600;
  color: #303133;
}

.overview-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}

.overview-card {
  background: white;
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.overview-card.total {
  grid-column: span 1;
}

.overview-card .card-icon {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
}

.overview-card.total .card-icon {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.overview-card.red .card-icon {
  background: linear-gradient(135deg, #f56c6c 0%, #e64343 100%);
}

.overview-card.yellow .card-icon {
  background: linear-gradient(135deg, #e6a23c 0%, #d48806 100%);
}

.overview-card.green .card-icon {
  background: linear-gradient(135deg, #67c23a 0%, #529b2e 100%);
}

.card-content {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.card-label {
  font-size: 14px;
  color: #909399;
}

.card-value {
  font-size: 32px;
  font-weight: 700;
  color: #303133;
}

.card-progress {
  margin-top: 8px;
}

.chart-section {
  margin-bottom: 24px;
}

.section-card {
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.section-title {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 24px;
}

.bar-chart {
  display: flex;
  justify-content: space-around;
  align-items: flex-end;
  height: 200px;
  padding: 0 16px;
}

.bar-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  flex: 1;
  max-width: 80px;
}

.bar-wrapper {
  width: 40px;
  height: 160px;
  background: #f5f7fa;
  border-radius: 4px;
  position: relative;
  overflow: hidden;
}

.bar {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  border-radius: 4px;
  transition: height 0.5s ease;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 8px;
}

.bar-value {
  font-size: 12px;
  font-weight: 600;
  color: white;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
}

.bar-label {
  font-size: 12px;
  color: #606266;
  text-align: center;
  white-space: nowrap;
}

.skills-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.skill-group {
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.skill-group.red { border-left: 4px solid #f56c6c; }
.skill-group.yellow { border-left: 4px solid #e6a23c; }
.skill-group.green { border-left: 4px solid #67c23a; }

.group-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 16px;
}

.skill-group.red .group-title { color: #f56c6c; }
.skill-group.yellow .group-title { color: #e6a23c; }
.skill-group.green .group-title { color: #67c23a; }

.skill-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.skill-chip {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 8px;
  border: 1px solid;
}

.chip-name {
  font-size: 14px;
  font-weight: 500;
}

.chip-value {
  font-size: 16px;
  font-weight: 700;
}
</style>
