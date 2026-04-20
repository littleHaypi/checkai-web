<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { List } from '@element-plus/icons-vue'
import { useResumeStore } from '@/stores/resume'
import { uploadResume } from '@/api'

const router = useRouter()
const resumeStore = useResumeStore()

const loading = ref(false)
const fileList = ref([])

// 上传前校验
const beforeUpload = (file) => {
  // 检查文件扩展名
  const fileName = file.name.toLowerCase()
  const isValidExt = fileName.endsWith('.pdf') || fileName.endsWith('.doc') || fileName.endsWith('.docx')
  const isLt10M = file.size / 1024 / 1024 < 10

  if (!isValidExt) {
    ElMessage.error('仅支持 PDF 和 Word 格式!')
    return false
  }
  if (!isLt10M) {
    ElMessage.error('文件大小不能超过 10MB!')
    return false
  }

  fileList.value = [file]
  handleUpload(file)
  return false
}

// 上传简历
const handleUpload = async (file) => {
  loading.value = true

  try {
    // 调用后端API解析简历
    const result = await uploadResume(file)
    console.log('解析结果:', result)

    // 保存到 store
    resumeStore.resumeInfo = {
      id: result.resumeId,
      fileName: file.name,
      uploadTime: new Date().toISOString()
    }

    console.log('上传结果:', result)

    // 保存技能列表
    resumeStore.skills = result.skillList && result.skillList.length > 0
      ? result.skillList.map(skill => ({
          ...skill,
          mastery: skill.mastery || 0,
          score: skill.score || 0,
          color: skill.color || 'red'
        }))
      : []

    // 保存项目列表
    resumeStore.projects = result.projectList && result.projectList.length > 0
      ? result.projectList.map(project => ({
          ...project
        }))
      : []

    console.log('保存到store - skills:', resumeStore.skills)
    console.log('保存到store - projects:', resumeStore.projects)

    ElMessage.success('简历解析完成!')
  } catch (error) {
    console.error('上传失败:', error)
    ElMessage.error('上传失败: ' + (error.message || '请重试'))
  } finally {
    loading.value = false
  }
}

// 跳转到结果页
const goToResult = () => {
  router.push('/resume-result')
}

// 手动选择文件
const handleClick = () => {
  const input = document.getElementById('file-input')
  if (input) {
    input.click()
  }
}

// 文件选择后
const handleFileChange = (event) => {
  const file = event.target.files[0]
  if (file) {
    beforeUpload(file)
  }
  // 清空input，允许重复选择同一文件
  event.target.value = ''
}
</script>

<template>
  <div class="home-container">
    <div class="upload-card">
      <div class="card-header">
        <h1 class="title">AI 面试辅导助手</h1>
        <p class="subtitle">上传简历，AI 帮你准备面试</p>
      </div>

      <!-- 隐藏的文件输入 -->
      <input
        id="file-input"
        type="file"
        accept=".pdf,.doc,.docx"
        style="display: none;"
        @change="handleFileChange"
      />

      <div class="upload-area" @click="handleClick">
        <div v-if="!loading && fileList.length === 0" class="upload-placeholder">
          <div class="upload-icon-box">📄</div>
          <p class="upload-text">点击上传简历</p>
          <p class="upload-hint">支持 PDF、Word 格式</p>
        </div>

        <div v-else-if="loading" class="loading-state">
          <div class="loading-spinner"></div>
          <p class="loading-text">正在解析简历...</p>
        </div>

        <div v-else class="success-state">
          <div class="success-icon-box">✓</div>
          <p class="file-name">{{ fileList[0]?.name }}</p>
        </div>
      </div>

      <div v-if="fileList.length > 0 && !loading" class="action-area">
        <el-button type="primary" size="large" class="enter-btn" @click="goToResult">
          进入面试准备
        </el-button>
      </div>

      <!-- 简历管理入口 -->
      <div class="resume-list-entry">
        <el-button type="text" @click="router.push('/resume-list')">
          <el-icon><List /></el-icon>
          查看已上传简历
        </el-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.home-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  padding: 20px;
}

.upload-card {
  background: white;
  border-radius: 16px;
  padding: 48px;
  width: 100%;
  max-width: 500px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
}

.card-header {
  text-align: center;
  margin-bottom: 40px;
}

.title {
  font-size: 32px;
  font-weight: 700;
  color: #303133;
  margin-bottom: 12px;
}

.subtitle {
  font-size: 16px;
  color: #909399;
}

.upload-area {
  border: 2px dashed #dcdfe6;
  border-radius: 12px;
  padding: 48px 24px;
  cursor: pointer;
  transition: all 0.3s;
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.upload-area:hover {
  border-color: #409eff;
  background: #f5f7fa;
}

.upload-placeholder,
.loading-state,
.success-state {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.upload-icon-box {
  font-size: 48px;
  margin-bottom: 16px;
}

.upload-text {
  font-size: 16px;
  color: #606266;
  margin-bottom: 8px;
}

.upload-hint {
  font-size: 14px;
  color: #909399;
}

.loading-spinner {
  width: 48px;
  height: 48px;
  border: 4px solid #f3f3f3;
  border-top: 4px solid #409eff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 16px;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.loading-text {
  font-size: 16px;
  color: #409eff;
}

.success-icon-box {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: #67c23a;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  font-weight: bold;
  margin-bottom: 12px;
}

.file-name {
  font-size: 14px;
  color: #606266;
  word-break: break-all;
  text-align: center;
}

.action-area {
  margin-top: 32px;
  text-align: center;
}

.enter-btn {
  width: 100%;
  height: 48px;
  font-size: 16px;
}

.resume-list-entry {
  margin-top: 24px;
  text-align: center;
}
</style>
