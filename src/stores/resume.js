import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useResumeStore = defineStore('resume', () => {
  // 简历基本信息
  const resumeInfo = ref({
    id: null,
    fileName: '',
    uploadTime: null
  })

  // 技能列表
  const skills = ref([])

  // 项目列表
  const projects = ref([])

  // 当前面试类型
  const interviewType = ref('skill') // skill | project

  // 当前面试项名称
  const currentInterviewName = ref('')

  // 当前面试题列表
  const questions = ref([])

  // 当前题目索引
  const currentQuestionIndex = ref(0)

  // AI 生成的面试题
  const aiQuestions = ref([])

  // 面试记录
  const interviewRecords = ref([])

  // ========== 新版面试流程状态 ==========
  // 当前题目（从后端获取）
  const currentQuestion = ref('')

  // 答题结果（提交后的评分结果）
  const answerResult = ref(null)

  // 面试总结（结束面试后）
  const interviewSummary = ref(null)

  // 是否正在等待后端响应
  const isLoading = ref(false)

  // 计算属性：总掌握度
  const totalMastery = computed(() => {
    if (skills.value.length === 0) return 0
    const sum = skills.value.reduce((acc, skill) => acc + (skill.mastery || 0), 0)
    return Math.round(sum / skills.value.length)
  })

  // 计算属性：按颜色分组的技能
  const skillsByColor = computed(() => {
    return {
      red: skills.value.filter(s => s.mastery < 60),
      yellow: skills.value.filter(s => s.mastery >= 60 && s.mastery < 80),
      green: skills.value.filter(s => s.mastery >= 80)
    }
  })

  // 方法：获取技能颜色
  function getSkillColor(mastery) {
    if (mastery >= 80) return 'green'
    if (mastery >= 60) return 'yellow'
    return 'red'
  }

  // 方法：更新技能掌握度
  function updateSkillMastery(skillName, mastery, score) {
    const skill = skills.value.find(s => s.name === skillName)
    if (skill) {
      skill.mastery = mastery
      skill.score = score
      skill.color = getSkillColor(mastery)
    }
  }

  // 方法：添加面试记录
  function addInterviewRecord(record) {
    interviewRecords.value.push({
      ...record,
      time: new Date().toISOString()
    })
  }

  // 方法：重置状态
  function reset() {
    resumeInfo.value = { id: null, fileName: '', uploadTime: null }
    skills.value = []
    projects.value = []
    questions.value = []
    currentQuestionIndex.value = 0
    interviewRecords.value = []
    // 重置新版面试状态
    currentQuestion.value = ''
    answerResult.value = null
    interviewSummary.value = null
    isLoading.value = false
  }

  // 重置面试相关状态（保持简历信息）
  function resetInterview() {
    currentQuestion.value = ''
    answerResult.value = null
    interviewSummary.value = null
    isLoading.value = false
  }

  return {
    resumeInfo,
    skills,
    projects,
    interviewType,
    currentInterviewName,
    questions,
    currentQuestionIndex,
    aiQuestions,
    interviewRecords,
    totalMastery,
    skillsByColor,
    getSkillColor,
    updateSkillMastery,
    addInterviewRecord,
    reset,
    resetInterview,
    // 新增状态
    currentQuestion,
    answerResult,
    interviewSummary,
    isLoading
  }
})
