import axios from 'axios'

const request = axios.create({
  baseURL: '/api',
  timeout: 120000  // 2分钟超时
})

// 请求拦截器
request.interceptors.request.use(
  config => {
    return config
  },
  error => {
    return Promise.reject(error)
  }
)

// 响应拦截器
request.interceptors.response.use(
  response => {
    return response.data
  },
  error => {
    return Promise.reject(error)
  }
)

// 1. 上传简历
export function uploadResume(file) {
  const formData = new FormData()
  formData.append('file', file)
  return request({
    url: '/resumes/upload',
    method: 'post',
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  })
}

// 2. 生成面试题
export function generateQuestions(resumeId, type, name) {
  return request({
    url: '/generate-questions',
    method: 'post',
    data: { resume_id: resumeId, type, name }
  })
}

// 3. 评估回答
export function answerEvaluate(resumeId, questionId, question, answerText) {
  return request({
    url: '/answer-evaluate',
    method: 'post',
    data: {
      resume_id: resumeId,
      question_id: questionId,
      question,
      answer_text: answerText
    }
  })
}

// 4. 获取技能掌握度
export function getSkillMastery(resumeId, skillName) {
  return request({
    url: '/skill-mastery',
    method: 'get',
    params: { resume_id: resumeId, skill_name: skillName }
  })
}

// 5. 获取简历解析结果
export function getResumeResult(resumeId) {
  return request({
    url: '/resume-result',
    method: 'get',
    params: { resume_id: resumeId }
  })
}

// 6. 获取总掌握度
export function getTotalMastery(resumeId) {
  return request({
    url: '/total-mastery',
    method: 'get',
    params: { resume_id: resumeId }
  })
}

// 7. 生成PDF
export function generatePdf(resumeId) {
  return request({
    url: '/generate-pdf',
    method: 'post',
    data: { resume_id: resumeId },
    responseType: 'blob'
  })
}

// ========== 简历管理 API ==========

// 获取简历列表
export function getResumes() {
  return request({
    url: '/resumes',
    method: 'get'
  })
}

// 获取单个简历详情
export function getResume(id) {
  return request({
    url: `/resumes/${id}`,
    method: 'get'
  })
}

// 删除简历
export function deleteResume(id) {
  return request({
    url: `/resumes/${id}`,
    method: 'delete'
  })
}

// 重新解析简历
export function reparseResume(id) {
  return request({
    url: `/resumes/${id}/reparse`,
    method: 'post'
  })
}

// 更新简历名称
export function updateResumeName(id, name) {
  return request({
    url: `/resumes/${id}`,
    method: 'put',
    data: { name }
  })
}

// ========== AI 面试题生成 API ==========

// AI 生成面试题
export function generateAIQuestions(resumeId, skillName, projectName) {
  return request({
    url: '/ai-generate-questions',
    method: 'post',
    data: {
      resume_id: resumeId,
      skill_name: skillName,
      project_name: projectName
    }
  })
}

// ========== 新版面试流程 API ==========

// 1. 开始面试 - 生成第一道题
export function startInterview(resumeId, questionType, skill, projectName) {
  return request({
    url: '/interview/start',
    method: 'post',
    data: {
      resumeId,
      questionType,
      skill,
      projectName
    }
  })
}

// 2. 获取下一题
export function getNextQuestion(resumeId, questionType, skill, projectName) {
  return request({
    url: '/interview/next',
    method: 'post',
    data: {
      resumeId,
      questionType,
      skill,
      projectName
    }
  })
}

// 3. 提交答案 + AI评分
export function submitAnswer(resumeId, question, questionType, skill, projectName, userAnswerText, voiceUrl) {
  return request({
    url: '/interview/submit',
    method: 'post',
    data: {
      resumeId,
      question,
      questionType,
      skill,
      projectName,
      userAnswerText,
      voiceUrl
    }
  })
}

// 4. 结束面试 + 计算平均分
export function endInterview(resumeId, questionType, skill, projectName) {
  return request({
    url: '/interview/end',
    method: 'post',
    data: {
      resumeId,
      questionType,
      skill,
      projectName
    }
  })
}

// 5. 获取答题记录列表
export function getInterviewRecords(resumeId) {
  return request({
    url: '/interview/records',
    method: 'get',
    params: { resumeId }
  })
}

// ==================== 异步版本接口 ====================

// 异步开始面试
export function startInterviewAsync(resumeId, questionType, skill, projectName) {
  return request({
    url: '/interview/start-async',
    method: 'post',
    data: {
      resumeId,
      questionType,
      skill,
      projectName
    }
  })
}

// 异步获取下一题
export function getNextQuestionAsync(resumeId, questionType, skill, projectName) {
  return request({
    url: '/interview/next-async',
    method: 'post',
    data: {
      resumeId,
      questionType,
      skill,
      projectName
    }
  })
}

// 异步提交答案
export function submitAnswerAsync(resumeId, question, questionType, skill, projectName, userAnswerText, voiceUrl) {
  return request({
    url: '/interview/submit-async',
    method: 'post',
    data: {
      resumeId,
      question,
      questionType,
      skill,
      projectName,
      userAnswerText,
      voiceUrl
    }
  })
}

// 查询任务状态
export function getTaskResult(taskId) {
  return request({
    url: `/interview/task/${taskId}`,
    method: 'get'
  })
}

// 获取历史答题记录
export function getAnswerRecords(resumeId) {
  return request({
    url: `/answer-records?resumeId=${resumeId}`,
    method: 'get'
  })
}

// 根据条件筛选历史答题记录
export function getAnswerRecordsByFilter(resumeId, questionType, skill, projectName) {
  let url = `/answer-records/filter?resumeId=${resumeId}`
  if (questionType) url += `&questionType=${questionType}`
  if (skill) url += `&skill=${encodeURIComponent(skill)}`
  if (projectName) url += `&projectName=${encodeURIComponent(projectName)}`
  return request({
    url,
    method: 'get'
  })
}

// ========== 百度语音识别 API ==========

// 语音识别 - 接收Base64字符串和原始音频长度
export async function recognizeSpeech(base64Audio, format = 'wav', audioLength = 0) {
  const data = {
    audio: base64Audio,
    format: format,
    len: audioLength
  }

  console.log('发送识别请求, Base64长度:', base64Audio.length, '原始长度:', audioLength)

  try {
    const response = await axios.post('/api/speech/recognize', data, {
      timeout: 30000
    })
    return response.data
  } catch (error) {
    console.error('识别请求失败:', error.response?.data || error.message)
    throw error
  }
}

export default request
