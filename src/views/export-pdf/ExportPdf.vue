<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useResumeStore } from '@/stores/resume'
import { jsPDF } from 'jspdf'

const router = useRouter()
const resumeStore = useResumeStore()

const isGenerating = ref(false)
const includeSkills = ref(true)
const includeProjects = ref(true)
const includeColor = ref(true)

// 技能颜色样式
const getSkillStyle = (color) => {
  const colors = {
    red: { bg: '#fef0f0', text: '#f56c6c', label: '需加强' },
    yellow: { bg: '#fdf6ec', text: '#e6a23c', label: '良好' },
    green: { bg: '#f0f9eb', text: '#67c23a', label: '优秀' }
  }
  return colors[color] || colors.red
}

// 获取技能对应的RGB颜色
const getSkillColorRGB = (color) => {
  const colors = {
    red: [245, 108, 108],
    yellow: [230, 162, 60],
    green: [103, 194, 58]
  }
  return colors[color] || colors.red
}

// 返回
const goBack = () => {
  router.push('/resume-result')
}

// 下载PDF
const downloadPdf = async () => {
  isGenerating.value = true

  try {
    // 模拟生成延迟
    await new Promise(resolve => setTimeout(resolve, 1500))

    // 创建PDF
    const doc = new jsPDF()
    const pageWidth = doc.internal.pageSize.getWidth()
    const margin = 20
    let yPos = margin

    // 标题
    doc.setFontSize(24)
    doc.setTextColor(51, 51, 51)
    doc.text('AI面试辅导助手', pageWidth / 2, yPos, { align: 'center' })
    yPos += 12

    doc.setFontSize(16)
    doc.text('能力评估报告', pageWidth / 2, yPos, { align: 'center' })
    yPos += 15

    // 分隔线
    doc.setDrawColor(102, 126, 234)
    doc.setLineWidth(0.5)
    doc.line(margin, yPos, pageWidth - margin, yPos)
    yPos += 10

    // 基本信息
    doc.setFontSize(12)
    doc.setTextColor(102, 102, 102)
    doc.text(`简历文件: ${resumeStore.resumeInfo.fileName}`, margin, yPos)
    yPos += 7
    doc.text(`生成时间: ${new Date().toLocaleString()}`, margin, yPos)
    yPos += 15

    // 技能掌握度部分
    if (includeSkills.value) {
      doc.setFontSize(14)
      doc.setTextColor(51, 51, 51)
      doc.text('技能掌握度', margin, yPos)
      yPos += 8

      doc.setLineWidth(0.3)
      doc.setDrawColor(64, 158, 255)
      doc.line(margin, yPos, pageWidth - margin, yPos)
      yPos += 10

      doc.setFontSize(11)
      for (const skill of resumeStore.skills) {
        const colorRGB = getSkillColorRGB(skill.color)

        // 技能名称
        doc.setTextColor(51, 51, 51)
        doc.text(`${skill.name}: `, margin, yPos)

        // 掌握度百分比
        doc.setTextColor(...colorRGB)
        doc.text(`${skill.mastery}%`, margin + 35, yPos)

        // 标签
        const label = getSkillStyle(skill.color).label
        doc.setTextColor(...colorRGB)
        doc.text(`[${label}]`, margin + 50, yPos)

        yPos += 8

        // 分页检查
        if (yPos > 270) {
          doc.addPage()
          yPos = margin
        }
      }
      yPos += 5
    }

    // 项目经历部分
    if (includeProjects.value) {
      doc.setFontSize(14)
      doc.setTextColor(51, 51, 51)
      doc.text('项目经历', margin, yPos)
      yPos += 8

      doc.setLineWidth(0.3)
      doc.setDrawColor(64, 158, 255)
      doc.line(margin, yPos, pageWidth - margin, yPos)
      yPos += 10

      doc.setFontSize(10)
      for (const project of resumeStore.projects) {
        // 项目名称
        doc.setFontSize(11)
        doc.setTextColor(51, 51, 51)
        doc.text(project.name, margin, yPos)
        yPos += 6

        // 技术栈
        doc.setTextColor(64, 158, 255)
        doc.text(`技术栈: ${project.techStack}`, margin + 5, yPos)
        yPos += 5

        // 描述
        doc.setTextColor(102, 102, 102)
        const descLines = doc.splitTextToSize(project.description, pageWidth - margin * 2 - 10)
        doc.text(descLines, margin + 5, yPos)
        yPos += descLines.length * 5 + 8

        // 分页检查
        if (yPos > 250) {
          doc.addPage()
          yPos = margin
        }
      }
    }

    // 总掌握度
    yPos += 5
    doc.setDrawColor(102, 126, 234)
    doc.setLineWidth(0.5)
    doc.line(margin, yPos, pageWidth - margin, yPos)
    yPos += 15

    doc.setFontSize(14)
    doc.setTextColor(51, 51, 51)
    doc.text('总体评估', margin, yPos)
    yPos += 10

    // 总掌握度数值
    const totalMastery = resumeStore.totalMastery
    let totalColor
    if (totalMastery >= 80) {
      totalColor = [103, 194, 58] // green
    } else if (totalMastery >= 60) {
      totalColor = [230, 162, 60] // yellow
    } else {
      totalColor = [245, 108, 108] // red
    }

    doc.setFontSize(28)
    doc.setTextColor(...totalColor)
    doc.text(`${totalMastery}%`, pageWidth / 2, yPos + 10, { align: 'center' })

    yPos += 25

    // 底部说明
    doc.setFontSize(9)
    doc.setTextColor(153, 153, 153)
    doc.text('此报告由AI面试辅导助手自动生成', pageWidth / 2, 285, { align: 'center' })

    // 保存PDF
    doc.save('面试评估报告.pdf')

    ElMessage.success('PDF下载成功!')
  } catch (error) {
    console.error('生成PDF失败:', error)
    ElMessage.error('生成PDF失败，请重试')
  }

  isGenerating.value = false
}
</script>

<template>
  <div class="export-pdf-container">
    <!-- 顶部 -->
    <div class="top-bar">
      <el-button @click="goBack">
        <el-icon><ArrowLeft /></el-icon>
        返回
      </el-button>
      <h1 class="page-title">导出简历报告</h1>
      <div></div>
    </div>

    <!-- 主内容 -->
    <div class="main-content">
      <!-- 左侧：简历预览 -->
      <div class="preview-section">
        <div class="section-card">
          <h2 class="section-title">简历预览</h2>

          <div class="resume-preview">
            <div class="resume-header">
              <h1>个人简历</h1>
              <p class="file-name">文件: {{ resumeStore.resumeInfo.fileName }}</p>
            </div>

            <!-- 技能部分 -->
            <div class="resume-section">
              <h3 class="section-title">专业技能</h3>
              <div class="skills-list">
                <div
                  v-for="skill in resumeStore.skills"
                  :key="skill.name"
                  class="skill-item"
                  :style="{ borderLeftColor: getSkillStyle(skill.color).text }"
                >
                  <span class="skill-name">{{ skill.name }}</span>
                  <el-tag
                    :style="{
                      backgroundColor: getSkillStyle(skill.color).bg,
                      color: getSkillStyle(skill.color).text,
                      borderColor: getSkillStyle(skill.color).text
                    }"
                    effect="plain"
                  >
                    掌握度 {{ skill.mastery }}% - {{ getSkillStyle(skill.color).label }}
                  </el-tag>
                </div>
              </div>
            </div>

            <!-- 项目部分 -->
            <div class="resume-section">
              <h3 class="section-title">项目经历</h3>
              <div class="projects-list">
                <div
                  v-for="project in resumeStore.projects"
                  :key="project.name"
                  class="project-item"
                >
                  <div class="project-header">
                    <h4>{{ project.name }}</h4>
                  </div>
                  <p class="project-tech">{{ project.techStack }}</p>
                  <p class="project-desc">{{ project.description }}</p>
                </div>
              </div>
            </div>

            <!-- 总结 -->
            <div class="resume-section summary">
              <div class="summary-item">
                <span class="summary-label">总掌握度</span>
                <span
                  class="summary-value"
                  :style="{
                    color: resumeStore.totalMastery >= 80 ? '#67c23a' : resumeStore.totalMastery >= 60 ? '#e6a23c' : '#f56c6c'
                  }"
                >
                  {{ resumeStore.totalMastery }}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 右侧：操作 -->
      <div class="action-section">
        <div class="section-card">
          <h2 class="section-title">导出选项</h2>

          <div class="export-options">
            <el-checkbox v-model="includeSkills" label="包含技能掌握度" border />
            <el-checkbox v-model="includeProjects" label="包含项目经历" border />
            <el-checkbox v-model="includeColor" label="包含颜色标注" border />
          </div>

          <div class="export-info">
            <el-alert
              title="导出说明"
              type="info"
              :closable="false"
            >
              <p>导出文件将包含您的简历信息及AI评估结果</p>
            </el-alert>
          </div>

          <div class="export-actions">
            <el-button
              type="primary"
              size="large"
              :loading="isGenerating"
              @click="downloadPdf"
            >
              <el-icon v-if="!isGenerating"><Download /></el-icon>
              {{ isGenerating ? '生成中...' : '下载PDF报告' }}
            </el-button>
          </div>
        </div>

        <!-- 技能统计 -->
        <div class="section-card stats-card">
          <h2 class="section-title">统计信息</h2>
          <div class="stats-list">
            <div class="stat-item">
              <span class="stat-label">技能总数</span>
              <span class="stat-value">{{ resumeStore.skills.length }}</span>
            </div>
            <div class="stat-item green">
              <span class="stat-label">优秀 (80-100)</span>
              <span class="stat-value">{{ resumeStore.skillsByColor.green.length }}</span>
            </div>
            <div class="stat-item yellow">
              <span class="stat-label">良好 (60-79)</span>
              <span class="stat-value">{{ resumeStore.skillsByColor.yellow.length }}</span>
            </div>
            <div class="stat-item red">
              <span class="stat-label">待加强 (0-59)</span>
              <span class="stat-value">{{ resumeStore.skillsByColor.red.length }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.export-pdf-container {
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

.main-content {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 24px;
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
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 1px solid #ebeef5;
}

.resume-preview {
  background: #fafafa;
  padding: 24px;
  border-radius: 8px;
  min-height: 500px;
}

.resume-header {
  text-align: center;
  margin-bottom: 32px;
}

.resume-header h1 {
  font-size: 28px;
  font-weight: 700;
  color: #303133;
  margin-bottom: 8px;
}

.file-name {
  font-size: 14px;
  color: #909399;
}

.resume-section {
  margin-bottom: 24px;
}

.resume-section h3 {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 16px;
  padding-bottom: 8px;
  border-bottom: 2px solid #409eff;
}

.skills-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.skill-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: white;
  border-radius: 6px;
  border-left: 4px solid;
}

.skill-name {
  font-size: 15px;
  font-weight: 500;
  color: #303133;
}

.projects-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.project-item {
  padding: 16px;
  background: white;
  border-radius: 6px;
}

.project-header h4 {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 8px;
}

.project-tech {
  font-size: 13px;
  color: #409eff;
  margin-bottom: 8px;
}

.project-desc {
  font-size: 14px;
  color: #606266;
  line-height: 1.6;
}

.summary {
  background: #f0f9eb;
  padding: 20px;
  border-radius: 8px;
  text-align: center;
}

.summary-item {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 16px;
}

.summary-label {
  font-size: 16px;
  color: #606266;
}

.summary-value {
  font-size: 36px;
  font-weight: 700;
}

.action-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.export-options {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 20px;
}

.export-info {
  margin-bottom: 20px;
}

.export-actions {
  text-align: center;
}

.export-actions .el-button {
  width: 100%;
  height: 48px;
  font-size: 16px;
}

.stats-card {
  flex: 1;
}

.stats-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.stat-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: #f5f7fa;
  border-radius: 6px;
}

.stat-item.green { border-left: 3px solid #67c23a; }
.stat-item.yellow { border-left: 3px solid #e6a23c; }
.stat-item.red { border-left: 3px solid #f56c6c; }

.stat-label {
  font-size: 14px;
  color: #606266;
}

.stat-value {
  font-size: 20px;
  font-weight: 700;
  color: #303133;
}
</style>
