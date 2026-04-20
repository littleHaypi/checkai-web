<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useResumesStore } from '@/stores/resumes'
import { useResumeStore } from '@/stores/resume'
import { uploadResume, getResumeResult } from '@/api'
import { ElMessage, ElMessageBox } from 'element-plus'

const router = useRouter()
const resumesStore = useResumesStore()
const resumeStore = useResumeStore()

// 上传文件
const fileList = ref([])
const uploadLoading = ref(false)

// 格式化日期
const formatDate = (dateString) => {
  if (!dateString) return '-'
  const date = new Date(dateString)
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

// 上传简历
const handleUpload = async (file) => {
  uploadLoading.value = true
  try {
    const result = await uploadResume(file.raw)
    ElMessage.success('简历上传成功')
    // 刷新列表
    await resumesStore.fetchResumes()
    // 跳转到简历详情
    resumeStore.resumeInfo = {
      id: result.resumeId,
      fileName: file.name,
      uploadTime: new Date().toISOString()
    }
    resumeStore.skills = result.skillList || []
    resumeStore.projects = result.projectList || []
    router.push('/resume-result')
  } catch (error) {
    ElMessage.error('简历上传失败: ' + (error.message || '未知错误'))
  } finally {
    uploadLoading.value = false
    fileList.value = []
  }
  return false // 阻止默认上传行为
}

// 选择简历
const selectResume = async (resume) => {
  // 设置基本信息
  resumeStore.resumeInfo = {
    id: resume.id,
    fileName: resume.fileName,
    uploadTime: resume.uploadTime
  }

  // 加载已保存的解析结果
  try {
    const result = await getResumeResult(resume.id)
    resumeStore.skills = result.skillList || []
    resumeStore.projects = result.projectList || []
  } catch (error) {
    console.error('加载简历解析结果失败:', error)
    resumeStore.skills = []
    resumeStore.projects = []
  }

  router.push('/resume-result')
}

// 删除简历
const handleDelete = async (resume) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除简历 "${resume.fileName}" 吗？此操作将同时删除相关的面试记录。`,
      '确认删除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    const success = await resumesStore.deleteResume(resume.id)
    if (success) {
      ElMessage.success('删除成功')
      // 如果当前正在查看这个简历，跳转走
      if (resumeStore.resumeInfo.id === resume.id) {
        resumeStore.reset()
        router.push('/resume-list')
      }
    } else {
      ElMessage.error('删除失败')
    }
  } catch {
    // 用户取消
  }
}

// 重新解析
const handleReparse = async (resume) => {
  try {
    await ElMessageBox.confirm(
      `确定要重新解析简历 "${resume.fileName}" 吗？此操作将重新提取技能和项目。`,
      '确认重新解析',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'info'
      }
    )
    const result = await resumesStore.reparseResume(resume.id)
    if (result) {
      ElMessage.success('重新解析成功')
      // 刷新列表
      await resumesStore.fetchResumes()
    } else {
      ElMessage.error('重新解析失败')
    }
  } catch {
    // 用户取消
  }
}

// 页面加载时获取简历列表
onMounted(() => {
  resumesStore.fetchResumes()
})
</script>

<template>
  <div class="resume-list-container">
    <!-- 顶部 -->
    <div class="top-bar">
      <h1 class="page-title">简历管理</h1>
      <el-button @click="router.push('/')">
        <el-icon><HomeFilled /></el-icon>
        首页
      </el-button>
    </div>

    <!-- 上传区域 -->
    <div class="upload-section">
      <el-upload
        v-model:file-list="fileList"
        :auto-upload="false"
        :show-file-list="false"
        accept=".pdf,.doc,.docx"
        :on-change="handleUpload"
      >
        <el-button type="primary" :loading="uploadLoading">
          <el-icon><Upload /></el-icon>
          {{ uploadLoading ? '上传中...' : '上传新简历' }}
        </el-button>
      </el-upload>
      <span class="upload-hint">支持 PDF、DOC、DOCX 格式</span>
    </div>

    <!-- 简历列表 -->
    <div class="resume-list">
      <el-table
        v-loading="resumesStore.loading"
        :data="resumesStore.resumes"
        style="width: 100%"
        :empty-text="'暂无简历，请上传简历开始面试辅导'"
      >
        <el-table-column prop="fileName" label="简历名称" min-width="200">
          <template #default="{ row }">
            <div class="resume-name">
              <el-icon><Document /></el-icon>
              <span>{{ row.fileName }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="uploadTime" label="上传时间" width="180">
          <template #default="{ row }">
            {{ formatDate(row.uploadTime) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="280" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="selectResume(row)">
              <el-icon><View /></el-icon>
              查看
            </el-button>
            <el-button type="warning" link @click="handleReparse(row)">
              <el-icon><Refresh /></el-icon>
              重解析
            </el-button>
            <el-button type="danger" link @click="handleDelete(row)">
              <el-icon><Delete /></el-icon>
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<style scoped>
.resume-list-container {
  padding: 20px;
  max-width: 1000px;
  margin: 0 auto;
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
  margin: 0;
}

.upload-section {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
  padding: 20px;
  background: #f5f7fa;
  border-radius: 8px;
}

.upload-hint {
  color: #909399;
  font-size: 14px;
}

.resume-list {
  background: white;
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.resume-name {
  display: flex;
  align-items: center;
  gap: 8px;
}

.resume-name .el-icon {
  color: #409eff;
  font-size: 18px;
}
</style>
