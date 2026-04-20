<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useResumeStore } from '@/stores/resume'
import { startInterview, getResumeResult } from '@/api'

const router = useRouter()
const resumeStore = useResumeStore()

// 加载状态 - 追踪当前加载的技能/项目
const loadingTarget = ref(null)  // 当前加载中的技能/项目名称

// 页面加载时从后端获取最新数据
onMounted(async () => {
  // 如果没有简历ID，跳转到列表页
  if (!resumeStore.resumeInfo.id) {
    ElMessage.warning('请先选择简历')
    router.push('/resume-list')
    return
  }

  // 从后端获取最新数据
  try {
    const result = await getResumeResult(resumeStore.resumeInfo.id)
    resumeStore.skills = result.skillList || []
    resumeStore.projects = result.projectList || []
  } catch (error) {
    console.error('获取数据失败:', error)
  }
})

// 技能颜色样式映射
const colorMap = {
  red: { bg: '#fef0f0', border: '#f56c6c', text: '#f56c6c' },
  yellow: { bg: '#fdf6ec', border: '#e6a23c', text: '#e6a23c' },
  green: { bg: '#f0f9eb', border: '#67c23a', text: '#67c23a' }
}

const getSkillStyle = (color) => {
  const style = colorMap[color] || colorMap.red
  return {
    backgroundColor: style.bg,
    borderColor: style.border,
    color: style.text
  }
}

// 开始技能面试
const startSkillInterview = async (skill) => {
  loadingTarget.value = skill.name
  resumeStore.resetInterview()
  try {
    // 调用后端接口开始面试，获取第一道题
    const result = await startInterview(
      resumeStore.resumeInfo.id,
      'skill',
      skill.name,
      null
    )

    resumeStore.interviewType = 'skill'
    resumeStore.currentInterviewName = skill.name
    resumeStore.currentQuestion = result.question
    resumeStore.answerResult = null

    router.push('/interview')
  } catch (error) {
    ElMessage.error('开始面试失败: ' + (error.message || '请重试'))
  } finally {
    loadingTarget.value = null
  }
}

// 开始项目面试
const startProjectInterview = async (project) => {
  loadingTarget.value = project.name
  resumeStore.resetInterview()
  try {
    // 调用后端接口开始面试，获取第一道题
    const result = await startInterview(
      resumeStore.resumeInfo.id,
      'project',
      null,
      project.name
    )

    resumeStore.interviewType = 'project'
    resumeStore.currentInterviewName = project.name
    resumeStore.currentQuestion = result.question
    resumeStore.answerResult = null

    router.push('/interview')
  } catch (error) {
    ElMessage.error('开始面试失败: ' + (error.message || '请重试'))
  } finally {
    loadingTarget.value = null
  }
}

// 生成报告
const generateReport = () => {
  router.push('/dashboard')
}

// 导出PDF
const exportPdf = () => {
  router.push('/export-pdf')
}
</script>

<template>
  <div class="resume-result-container">
    <!-- 顶部操作栏 -->
    <div class="top-bar">
      <h1 class="page-title">简历解析结果</h1>
      <div class="top-actions">
        <el-button type="warning" @click="generateReport">
          <el-icon><DataAnalysis /></el-icon>
          能力评估
        </el-button>
        <el-button type="success" @click="exportPdf">
          <el-icon><Download /></el-icon>
          导出PDF
        </el-button>
      </div>
    </div>

    <!-- 主内容区 -->
    <div class="main-content">
      <!-- 左侧：技能列表 -->
      <div class="left-panel">
        <div class="panel-header">
          <h2 class="panel-title">
            <el-icon><Star /></el-icon>
            技能列表
          </h2>
        </div>
        <div class="skill-list">
          <div
            v-for="skill in resumeStore.skills"
            :key="skill.name"
            class="skill-card"
            :style="getSkillStyle(skill.color)"
          >
            <div class="skill-info">
              <span class="skill-name">{{ skill.name }}</span>
              <span class="skill-mastery" :style="{ color: skill.color === 'red' ? '#f56c6c' : skill.color === 'yellow' ? '#e6a23c' : '#67c23a' }">
                {{ skill.mastery }}分
              </span>
            </div>
            <el-button
              size="small"
              :type="skill.color === 'green' ? 'success' : skill.color === 'yellow' ? 'warning' : 'danger'"
              :loading="loadingTarget === skill.name"
              @click="startSkillInterview(skill)"
            >
              AI 面试
            </el-button>
          </div>
        </div>
      </div>

      <!-- 右侧：项目列表 -->
      <div class="right-panel">
        <div class="panel-header">
          <h2 class="panel-title">
            <el-icon><Folder /></el-icon>
            项目经历
          </h2>
        </div>
        <div class="project-list">
          <div
            v-for="project in resumeStore.projects"
            :key="project.name"
            class="project-card"
          >
            <div class="project-header">
              <h3 class="project-name">{{ project.name }}</h3>
              <el-tag type="primary" effect="plain">{{ project.techStack.split(' + ')[0] }}</el-tag>
            </div>
            <p class="project-desc">{{ project.description }}</p>
            <div class="project-techs">
              <el-tag
                v-for="tech in project.techStack.split(' + ')"
                :key="tech"
                size="small"
                effect="plain"
                class="tech-tag"
              >
                {{ tech }}
              </el-tag>
            </div>
            <el-button type="primary" size="small" class="project-interview-btn" :loading="loadingTarget === project.name" @click="startProjectInterview(project)">
              AI 面试
            </el-button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.resume-result-container {
  min-height: 100vh;
  padding: 24px;
}

.top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: white;
  padding: 20px 32px;
  border-radius: 12px;
  margin-bottom: 24px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.page-title {
  font-size: 24px;
  font-weight: 600;
  color: #303133;
}

.top-actions {
  display: flex;
  gap: 12px;
}

.main-content {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}

.left-panel,
.right-panel {
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.panel-header {
  margin-bottom: 20px;
}

.panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 18px;
  font-weight: 600;
  color: #303133;
}

.skill-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.skill-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-radius: 8px;
  border-left: 4px solid;
  transition: transform 0.2s;
}

.skill-card:hover {
  transform: translateX(4px);
}

.skill-info {
  display: flex;
  align-items: center;
  gap: 16px;
}

.skill-name {
  font-size: 16px;
  font-weight: 500;
  color: #303133;
}

.skill-mastery {
  font-size: 20px;
  font-weight: 700;
}

.project-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.project-card {
  padding: 20px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  transition: all 0.3s;
}

.project-card:hover {
  border-color: #409eff;
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.1);
}

.project-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.project-name {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.project-desc {
  font-size: 14px;
  color: #606266;
  line-height: 1.6;
  margin-bottom: 12px;
}

.project-techs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.tech-tag {
  background: #f0f9eb;
  border-color: #e1f3d8;
  color: #67c23a;
}

.project-interview-btn {
  width: 100%;
}
</style>
