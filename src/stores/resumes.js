import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getResumes, deleteResume as apiDeleteResume, reparseResume as apiReparseResume } from '@/api'

export const useResumesStore = defineStore('resumes', () => {
  // 简历列表
  const resumes = ref([])

  // 加载状态
  const loading = ref(false)

  // 方法：获取所有简历
  async function fetchResumes() {
    loading.value = true
    try {
      const data = await getResumes()
      resumes.value = data
    } catch (error) {
      console.error('获取简历列表失败:', error)
      resumes.value = []
    } finally {
      loading.value = false
    }
  }

  // 方法：删除简历
  async function deleteResume(id) {
    try {
      await apiDeleteResume(id)
      // 从列表中移除
      resumes.value = resumes.value.filter(r => r.id !== id)
      return true
    } catch (error) {
      console.error('删除简历失败:', error)
      return false
    }
  }

  // 方法：重新解析简历
  async function reparseResume(id) {
    try {
      const result = await apiReparseResume(id)
      return result
    } catch (error) {
      console.error('重新解析简历失败:', error)
      return null
    }
  }

  return {
    resumes,
    loading,
    fetchResumes,
    deleteResume,
    reparseResume
  }
})
