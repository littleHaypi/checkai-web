<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Microphone, ArrowLeft, Loading, Delete } from '@element-plus/icons-vue'
import { useResumeStore } from '@/stores/resume'
import { getNextQuestion, submitAnswer, endInterview, getAnswerRecords, getAnswerRecordsByFilter } from '@/api'

const router = useRouter()
const resumeStore = useResumeStore()

// 加载状态
const isLoading = ref(false)
const isSubmitting = ref(false)
const isEvaluating = ref(false)

// 录音状态
const isRecording = ref(false)
const isRecognizing = ref(false)  // 百度识别中
const isButtonLoading = ref(false)  // 按钮加载状态

// 百度语音识别
let confirmedText = ''  // 已确认的文字
let currentStream = null  // 当前麦克风流
let audioContextRef = null  // AudioContext引用
let scriptProcessorRef = null  // ScriptProcessor引用

// WebSocket连接
let ws = null  // WebSocket连接

// 实时识别文本
const realTimeText = ref('')

// 当前用户答案
const userAnswer = ref('')

// 答题结果
const answerResult = ref(null)

// 上一题记录
const lastQuestion = ref(null)
const lastAnswer = ref('')
const lastAnswerResult = ref(null)

// 面试总结
const interviewSummary = ref(null)

// 是否已结束面试
const isInterviewEnded = ref(false)

// 预加载下一题
const nextQuestion = ref(null)
const isPreloading = ref(false)
const isExporting = ref(false)
const exportProgress = ref(0)
const exportStatus = ref('')
const exportTip = ref('正在发起导出任务...')
let exportPollingTimer = null
let exportTaskId = ''
let pollingTimer = null

// 历史答题记录
const historyRecords = ref([])
const selectedRecord = ref(null)
const isHistoryLoading = ref(false)

// 评分轮询
let scorePollingTimer = null
const currentRecordId = ref(null)

// 轮询检查评分结果
const startScorePolling = (recordId) => {
  currentRecordId.value = recordId
  stopScorePolling()

  scorePollingTimer = setInterval(async () => {
    try {
      const response = await fetch(`/api/answer-records/${recordId}`)
      if (response.ok) {
        const record = await response.json()
        if (record.score && record.score > 0) {
          // 评分已完成
          answerResult.value = {
            score: record.score,
            comment: record.comment,
            correctPoint: record.correctPoint,
            errorPoint: record.errorPoint,
            suggestion: record.suggestion
          }
          stopScorePolling()
          // 刷新历史记录
          loadHistoryRecords()
          ElMessage.success('评分完成')
        }
      }
    } catch (error) {
      console.error('检查评分结果失败:', error)
    }
  }, 2000) // 每2秒检查一次
}

const stopScorePolling = () => {
  if (scorePollingTimer) {
    clearInterval(scorePollingTimer)
    scorePollingTimer = null
  }
  currentRecordId.value = null
}

// 当前题目
const currentQuestion = computed(() => {
  return resumeStore.currentQuestion || ''
})

// 历史记录详情弹窗显示状态
const showRecordDetail = computed(() => selectedRecord.value !== null)

// 语气词列表
const fillerWords = ['嗯', '啊', '哦', '额', '呃', '呀', '吧', '呢', '嘛', '哈', '嘿', '嗯嗯', '啊啊', '哦哦']

// 是否有语气词
const hasFillerWords = computed(() => {
  return fillerWords.some(word => confirmedText.includes(word))
})

// 高亮语气词后的文本（用于显示）
const highlightedText = computed(() => {
  let text = realTimeText.value
  fillerWords.forEach(word => {
    // 匹配语气词，用span高亮
    text = text.replace(new RegExp(`(${word})`, 'g'), '<span class="filler-word">$1</span>')
  })
  return text
})

// 消除语气词
const removeFillerWords = () => {
  let text = confirmedText
  fillerWords.forEach(word => {
    text = text.replace(new RegExp(word, 'g'), '')
  })
  // 去除多余的空格
  text = text.replace(/\s+/g, ' ').trim()
  confirmedText = text
  realTimeText.value = text
  userAnswer.value = text
}

// 加载历史答题记录
const loadHistoryRecords = async () => {
  if (!resumeStore.resumeInfo?.id) return

  isHistoryLoading.value = true
  try {
    // 根据当前技能或项目筛选
    const skill = resumeStore.interviewType === 'skill' ? resumeStore.currentInterviewName : null
    const projectName = resumeStore.interviewType === 'project' ? resumeStore.currentInterviewName : null

    const records = await getAnswerRecordsByFilter(
      resumeStore.resumeInfo.id,
      resumeStore.interviewType,
      skill,
      projectName
    )
    historyRecords.value = records || []
  } catch (error) {
    console.error('加载历史记录失败:', error)
  } finally {
    isHistoryLoading.value = false
  }
}

// 初始化
onMounted(async () => {
  if (!currentQuestion.value) {
    ElMessage.error('请先选择技能或项目开始面试')
    router.push('/resume-result')
    return
  }

  // 加载历史答题记录
  loadHistoryRecords()

  // 预加载下一题
  preloadNextQuestion()
})

onUnmounted(() => {
  // 停止录音
  if (isRecording.value) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'finish' }))
      ws.close()
    }
    if (scriptProcessorRef) {
      scriptProcessorRef.disconnect()
    }
    if (audioContextRef) {
      audioContextRef.close()
    }
    if (currentStream) {
      currentStream.getTracks().forEach(track => track.stop())
    }
  }
  if (pollingTimer) {
    clearInterval(pollingTimer)
  }
  // 停止评分轮询
  stopScorePolling()
})

// 切换录音状态
const toggleRecording = () => {
  if (isRecording.value) {
    stopRecordingAndRecognize()
  } else {
    startRecording()
  }
}

// 开始录音（实时识别）
const startRecording = async () => {
  try {
    // 清空之前的识别结果
    confirmedText = ''
    realTimeText.value = ''

    // 建立WebSocket连接
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}/ws/asr`
    ws = new WebSocket(wsUrl)

    ws.onopen = () => {
      console.log('WebSocket连接已建立')
    }

    ws.onmessage = (event) => {
      console.log('收到WebSocket消息:', event.data)
      try {
        const data = JSON.parse(event.data)

        if (data.type === 'connected') {
          console.log('已连接到百度语音识别服务')
        } else if (data.type === 'mid') {
          // 中间结果（当前正在输入的内容）
          realTimeText.value = confirmedText + data.result
        } else if (data.type === 'final') {
          // 最终结果（追加到已有文本后面）
          confirmedText += data.result
          realTimeText.value = confirmedText
          userAnswer.value = confirmedText
        } else if (data.error) {
          console.error('识别错误:', data.error)
          ElMessage.error('识别错误: ' + data.error)
        }
      } catch (e) {
        console.error('解析消息失败:', e)
      }
    }

    ws.onerror = (error) => {
      console.error('WebSocket错误:', error)
      ElMessage.error('连接识别服务失败')
    }

    ws.onclose = () => {
      console.log('WebSocket连接已关闭')
    }

    // 等待WebSocket连接建立
    await new Promise((resolve, reject) => {
      ws.onopen = () => {
        console.log('WebSocket连接已建立')
        resolve()
      }
      ws.onerror = (error) => {
        reject(error)
      }
      // 超时处理
      setTimeout(() => reject(new Error('连接超时')), 5000)
    })

    // 请求麦克风权限
    const stream = await navigator.mediaDevices.getUserMedia({ audio: {
      sampleRate: 16000,
      channelCount: 1,
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false
    } })

    console.log('麦克风轨道:', stream.getAudioTracks())

    // 使用 AudioContext 直接捕获音频
    const audioContext = new AudioContext({ sampleRate: 16000 })
    console.log('AudioContext 采样率:', audioContext.sampleRate)

    const source = audioContext.createMediaStreamSource(stream)

    // 使用 ScriptProcessor 捕获音频数据（必须是2的幂次方）
    const bufferSize = 1024 // 1024采样点，约64ms的音频
    const scriptProcessor = audioContext.createScriptProcessor(bufferSize, 1, 1)

    scriptProcessor.onaudioprocess = (event) => {
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        return
      }

      const inputData = event.inputBuffer.getChannelData(0)

      // 转换为16位PCM
      const pcmData = new Int16Array(inputData.length)
      for (let i = 0; i < inputData.length; i++) {
        const sample = Math.max(-1, Math.min(1, inputData[i]))
        pcmData[i] = sample < 0 ? sample * 0x8000 : sample * 0x7FFF
      }

      // 转换为Base64并发送
      const base64 = btoa(String.fromCharCode(...new Uint8Array(pcmData.buffer)))
      ws.send(JSON.stringify({ type: 'audio', data: base64 }))
    }

    source.connect(scriptProcessor)
    scriptProcessor.connect(audioContext.destination)

    // 保存引用以便停止
    currentStream = stream
    audioContextRef = audioContext
    scriptProcessorRef = scriptProcessor

    console.log('开始实时录音识别')

    isRecording.value = true
    isRecognizing.value = true
    isButtonLoading.value = false
    realTimeText.value = ''
    ElMessage.success('开始录音，请说话')

  } catch (error) {
    console.error('录音失败:', error)
    isButtonLoading.value = false
    ElMessage.error('无法访问麦克风或连接失败: ' + error.message)
  }
}

// 停止录音
const stopRecordingAndRecognize = () => {
  console.log('停止录音')

  // 发送结束信号
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'finish' }))
  }

  // 停止音频处理
  if (scriptProcessorRef) {
    scriptProcessorRef.disconnect()
    scriptProcessorRef = null
  }
  if (audioContextRef) {
    audioContextRef.close()
    audioContextRef = null
  }
  if (currentStream) {
    currentStream.getTracks().forEach(track => track.stop())
    currentStream = null
  }

  // 关闭WebSocket
  if (ws) {
    ws.close()
    ws = null
  }

  // 清理已确认的文本（下次录音时重新开始）
  // 注意：这里保留confirmedText，因为用户可能需要查看完整答案

  isRecording.value = false
  isRecognizing.value = false
  isButtonLoading.value = false
}

// 处理PCM音频数据
const processPcmAudio = async (pcmData) => {
  try {
    isRecognizing.value = true

    console.log('发送音频到后端, 大小:', pcmData.byteLength)

    // 创建FormData
    const formData = new FormData()
    const pcmBlob = new Blob([pcmData.buffer], { type: 'audio/pcm' })
    formData.append('audio', pcmBlob, 'recording.pcm')

    // 发送到后端API
    const response = await fetch('/api/speech/recognize', {
      method: 'POST',
      body: formData
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error('识别失败: ' + errorText)
    }

    const result = await response.text()
    console.log('识别结果:', result)

    if (result) {
      realTimeText.value = result
      userAnswer.value = result
      ElMessage.success('识别成功')
    } else {
      ElMessage.warning('未能识别到内容')
    }

    isRecognizing.value = false
    isButtonLoading.value = false

  } catch (error) {
    console.error('识别失败:', error)
    ElMessage.error('语音识别失败: ' + error.message)
    isRecognizing.value = false
    isButtonLoading.value = false
  }
}

// 转换为16kHz PCM (备用)
const convertToPcm = async (blob) => {
  const arrayBuffer = await blob.arrayBuffer()
  console.log('arrayBuffer 大小:', arrayBuffer.byteLength)

  const ctx = new AudioContext()
  const originalBuffer = await ctx.decodeAudioData(arrayBuffer)

  console.log('原始采样率:', originalBuffer.sampleRate)
  console.log('原始音频时长:', originalBuffer.duration, '秒')
  console.log('原始音频长度:', originalBuffer.length, '采样点')

  // 检查是否有音频数据 - 直接从原始buffer获取
  const channelData = originalBuffer.getChannelData(0)
  let sum = 0
  let maxVal = 0
  for (let i = 0; i < Math.min(10000, channelData.length); i++) {
    const absVal = Math.abs(channelData[i])
    sum += absVal
    if (absVal > maxVal) maxVal = absVal
  }
  console.log('前10000个采样点 - 平均值:', sum / 10000, '最大值:', maxVal)

  // 重新采样到 16kHz
  const targetSampleRate = 16000
  const resampledBuffer = reSample(ctx, originalBuffer, targetSampleRate)

  console.log('重采样后采样率:', resampledBuffer.sampleRate)
  console.log('重采样后长度:', resampledBuffer.length, '采样点')

  // 转为 PCM 格式（16位有符号整数）
  const pcmData = audioBufferToPcm(resampledBuffer)
  ctx.close()

  // 检查PCM数据
  const pcmView = new Int16Array(pcmData)
  let pcmSum = 0
  let pcmMax = 0
  for (let i = 0; i < Math.min(100, pcmView.length); i++) {
    const absVal = Math.abs(pcmView[i])
    pcmSum += absVal
    if (absVal > pcmMax) pcmMax = absVal
  }
  console.log('PCM前100个采样点 - 平均值:', pcmSum / 100, '最大值:', pcmMax)
  console.log('PCM大小:', pcmData.byteLength)

  return pcmData
}

// AudioBuffer 转 PCM
const audioBufferToPcm = (buffer) => {
  const length = buffer.length
  const pcmData = new Int16Array(length)
  const channelData = buffer.getChannelData(0)

  for (let i = 0; i < length; i++) {
    const sample = Math.max(-1, Math.min(1, channelData[i]))
    pcmData[i] = sample < 0 ? sample * 0x8000 : sample * 0x7FFF
  }

  return pcmData.buffer
}

// 重新采样
const reSample = (ctx, buffer, targetSampleRate) => {
  const channels = buffer.numberOfChannels
  const length = Math.round(buffer.length * targetSampleRate / buffer.sampleRate)
  const result = ctx.createBuffer(channels, length, targetSampleRate)

  for (let channel = 0; channel < channels; channel++) {
    const inputData = buffer.getChannelData(channel)
    const outputData = result.getChannelData(channel)

    for (let i = 0; i < length; i++) {
      const position = i * buffer.sampleRate / targetSampleRate
      const index = Math.floor(position)
      const fraction = position - index

      if (index + 1 < inputData.length) {
        outputData[i] = inputData[index] * (1 - fraction) + inputData[index + 1] * fraction
      } else {
        outputData[i] = inputData[index] || 0
      }
    }
  }

  return result
}

// 清空文本
const clearText = () => {
  realTimeText.value = ''
  userAnswer.value = ''
  confirmedText = ''
}

// 导出答题记录
const handleExport = async () => {
  if (isExporting.value) return

  isExporting.value = true
  exportProgress.value = 0
  exportStatus.value = ''
  exportTip.value = '正在发起导出任务...'

  try {
    // 发起导出任务
    const params = new URLSearchParams()
    params.append('resumeId', resumeStore.resumeInfo.id)

    const response = await fetch(`/api/answer-records/export?${params}`, {
      method: 'POST'
    })

    const data = await response.json()

    if (data.error) {
      ElMessage.error(data.error)
      isExporting.value = false
      return
    }

    exportTaskId = data.taskId
    exportTip.value = '导出任务已发起，等待完成...'

    // 轮询导出进度
    exportPollingTimer = setInterval(async () => {
      try {
        const statusRes = await fetch(`/api/answer-records/export/${exportTaskId}/status`)
        const statusData = await statusRes.json()

        exportProgress.value = statusData.progress

        if (statusData.status === 'completed') {
          // 导出完成，下载文件
          clearInterval(exportPollingTimer)
          exportStatus.value = 'success'
          exportTip.value = '导出完成，正在下载...'

          // 触发下载
          const downloadRes = await fetch(`/api/answer-records/export/${exportTaskId}/download`)
          if (downloadRes.ok) {
            const blob = await downloadRes.blob()
            const url = window.URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = '答题记录.xlsx'
            document.body.appendChild(a)
            a.click()
            window.URL.revokeObjectURL(url)
            document.body.removeChild(a)

            ElMessage.success('导出成功')
          }

          isExporting.value = false
          exportProgress.value = 100
        } else if (statusData.status === 'failed') {
          clearInterval(exportPollingTimer)
          exportStatus.value = 'exception'
          exportTip.value = '导出失败: ' + (statusData.error || '未知错误')
          isExporting.value = false
          ElMessage.error('导出失败')
        } else {
          const processed = statusData.processed || 0
          const total = statusData.total || 0
          exportTip.value = `已导出 ${processed} / ${total} 条`
        }
      } catch (e) {
        console.error('查询导出进度失败:', e)
      }
    }, 2000)

  } catch (error) {
    console.error('导出失败:', error)
    ElMessage.error('导出失败: ' + (error.message || '请重试'))
    isExporting.value = false
  }
}

// 预加载下一题
const preloadNextQuestion = async () => {
  if (isPreloading.value || isInterviewEnded.value) return

  isPreloading.value = true
  try {
    const result = await getNextQuestion(
      resumeStore.resumeInfo.id,
      resumeStore.interviewType,
      resumeStore.interviewType === 'skill' ? resumeStore.currentInterviewName : null,
      resumeStore.interviewType === 'project' ? resumeStore.currentInterviewName : null
    )
    nextQuestion.value = result.question
    console.log('预加载下一题成功:', nextQuestion.value)
  } catch (error) {
    console.warn('预加载下一题失败:', error)
  } finally {
    isPreloading.value = false
  }
}

// 提交答案
const handleSubmit = async () => {
  if (!userAnswer.value.trim()) {
    ElMessage.warning('请先答题')
    return
  }

  isSubmitting.value = true

  // 保存当前题目和答案，用于显示和上一题记录
  const currentQ = currentQuestion.value
  const currentA = userAnswer.value

  try {
    // 提交答案（评分异步进行）
    const result = await submitAnswer(
      resumeStore.resumeInfo.id,
      currentQ,
      resumeStore.interviewType,
      resumeStore.interviewType === 'skill' ? resumeStore.currentInterviewName : null,
      resumeStore.interviewType === 'project' ? resumeStore.currentInterviewName : null,
      currentA,
      null
    )

    // 保存上一题记录
    lastQuestion.value = currentQ
    lastAnswer.value = currentA
    lastAnswerResult.value = result

    // 显示当前题的评分结果（显示"评分中"）
    answerResult.value = result

    // 启动轮询检查评分结果（传入recordId）
    if (result.recordId) {
      startScorePolling(result.recordId)
    }

    // 预加载下一题（异步进行，不跳转）
    preloadNextQuestion()

    ElMessage.success('答题完成，AI正在评分中...')

    // 刷新历史记录
    loadHistoryRecords()

  } catch (error) {
    console.error('提交答案失败:', error)
    ElMessage.error('提交失败: ' + (error.message || '请重试'))
  } finally {
    isSubmitting.value = false
  }
}

// 获取下一题
const handleNextQuestion = async () => {
  // 停止轮询检查评分
  stopScorePolling()

  answerResult.value = null
  userAnswer.value = ''
  realTimeText.value = ''
  confirmedText = ''

  // 刷新历史记录（获取最新评分结果）
  loadHistoryRecords()

  try {
    // 优先使用预加载的题目
    if (nextQuestion.value) {
      resumeStore.currentQuestion = nextQuestion.value
      nextQuestion.value = null
    } else {
      // 如果没有预加载，重新请求
      const result = await getNextQuestion(
        resumeStore.resumeInfo.id,
        resumeStore.interviewType,
        resumeStore.interviewType === 'skill' ? resumeStore.currentInterviewName : null,
        resumeStore.interviewType === 'project' ? resumeStore.currentInterviewName : null
      )
      resumeStore.currentQuestion = result.question
    }

    // 预加载下一题
    preloadNextQuestion()

  } catch (error) {
    console.error('获取下一题失败:', error)
    ElMessage.error('获取下一题失败: ' + (error.message || '请重试'))
  }
}

// 查看上一题
const showLastQuestion = () => {
  if (!lastQuestion.value) {
    ElMessage.warning('暂无上一题')
    return
  }

  // 保存当前题目
  const tempQ = currentQuestion.value
  const tempA = userAnswer.value
  const tempR = answerResult.value

  // 切换到上一题
  resumeStore.currentQuestion = lastQuestion.value
  userAnswer.value = lastAnswer.value
  answerResult.value = lastAnswerResult.value

  // 把当前题保存为上一题（这样可以来回切换）
  lastQuestion.value = tempQ
  lastAnswer.value = tempA
  lastAnswerResult.value = tempR
}

// 结束面试
const handleEndInterview = async () => {
  isLoading.value = true

  try {
    const result = await endInterview(
      resumeStore.resumeInfo.id,
      resumeStore.interviewType,
      resumeStore.interviewType === 'skill' ? resumeStore.currentInterviewName : null,
      resumeStore.interviewType === 'project' ? resumeStore.currentInterviewName : null
    )

    interviewSummary.value = result
    resumeStore.interviewSummary = result
    isInterviewEnded.value = true

  } catch (error) {
    console.error('结束面试失败:', error)
    ElMessage.error('结束面试失败: ' + (error.message || '请重试'))
  } finally {
    isLoading.value = false
  }
}

// 返回简历结果页
const goBack = () => {
  router.push('/resume-result')
}

// 重新开始面试
const restartInterview = () => {
  isInterviewEnded.value = false
  interviewSummary.value = null
  answerResult.value = null
  userAnswer.value = ''
  realTimeText.value = ''
  nextQuestion.value = null
  resumeStore.resetInterview()
  router.push('/resume-result')
}

// 获取分数颜色
const getScoreColor = (score) => {
  if (score >= 80) return '#67c23a'
  if (score >= 60) return '#e6a23c'
  return '#f56c6c'
}
</script>

<template>
  <div class="interview-container">
    <!-- 顶部栏 -->
    <div class="top-bar">
      <el-button @click="goBack">
        <el-icon><ArrowLeft /></el-icon>
        返回
      </el-button>
      <div class="interview-info">
        <el-tag type="primary">{{ resumeStore.interviewType === 'skill' ? '技能面试' : '项目面试' }}</el-tag>
        <span class="target-name">{{ resumeStore.currentInterviewName }}</span>
      </div>
      <el-button type="danger" @click="handleEndInterview" :loading="isLoading">
        结束面试
      </el-button>
    </div>

    <!-- 面试总结弹窗 -->
    <div v-if="isInterviewEnded" class="summary-container">
      <el-card class="summary-card">
        <template #header>
          <div class="summary-header">
            <h2>面试总结</h2>
          </div>
        </template>

        <div class="summary-content">
          <div class="summary-stat">
            <div class="stat-item">
              <span class="stat-label">面试类型</span>
              <span class="stat-value">{{ interviewSummary.questionType === 'skill' ? '技能面试' : '项目面试' }}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">面试目标</span>
              <span class="stat-value">{{ interviewSummary.targetName }}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">答题数量</span>
              <span class="stat-value">{{ interviewSummary.totalQuestions }} 题</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">平均分</span>
              <span class="stat-value score" :style="{ color: getScoreColor(interviewSummary.avgScore) }">
                {{ Math.round(interviewSummary.avgScore) }} 分
              </span>
            </div>
          </div>

          <div class="overall-comment">
            <h4>整体评价</h4>
            <p>{{ interviewSummary.overallComment }}</p>
          </div>

          <div class="records-list">
            <h4>答题详情</h4>
            <el-table :data="interviewSummary.records" stripe>
              <el-table-column prop="question" label="题目" show-overflow-tooltip />
              <el-table-column prop="score" label="分数" width="80">
                <template #default="{ row }">
                  <el-tag :color="getScoreColor(row.score)" style="color: white">
                    {{ row.score }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="comment" label="评语" show-overflow-tooltip />
            </el-table>
          </div>
        </div>

        <div class="summary-actions">
          <el-button type="primary" @click="restartInterview">继续面试</el-button>
          <el-button @click="goBack">返回首页</el-button>
        </div>
      </el-card>
    </div>

    <!-- 面试内容区 -->
    <div v-else class="interview-content">
      <div class="main-content">
      <!-- 题目区 -->
      <div class="question-section">
        <el-card class="question-card">
          <template #header>
            <div class="question-header">
              <span class="question-label">面试题</span>
              <el-button v-if="lastQuestion" link type="primary" @click="showLastQuestion">
                查看上一题
              </el-button>
            </div>
          </template>
          <div class="question-text">
            {{ currentQuestion }}
          </div>
        </el-card>
      </div>

      <!-- 答题区 -->
      <div class="answer-section">
        <el-card class="answer-card">
          <template #header>
            <div class="answer-header">
              <span class="answer-label">你的答案</span>
              <div class="recording-controls">
                <el-tag v-if="isRecording" type="danger" class="recording-tag">
                  <span class="recording-dot"></span>
                  录音中
                </el-tag>
                <el-tag v-if="isRecognizing" type="warning">
                  <span class="recording-dot"></span>
                  百度识别中...
                </el-tag>
                <!-- 点击开始/点击停止 -->
                <el-button
                  v-if="!answerResult"
                  :type="isRecording ? 'danger' : 'primary'"
                  circle
                  :loading="isButtonLoading"
                  @click="toggleRecording"
                >
                  <el-icon><Microphone /></el-icon>
                </el-button>
              </div>
            </div>
          </template>

          <div class="answer-input">
            <!-- 实时识别显示区 -->
            <div v-if="isRecording" class="real-time-box">
              <div class="real-time-label">
                <span class="listening-dot"></span>
                正在识别...
              </div>
              <div class="real-time-text" v-html="highlightedText"></div>
            </div>

            <!-- 最终答案输入区 -->
            <div class="answer-textarea-wrapper">
              <el-input
                v-model="userAnswer"
                type="textarea"
                :rows="6"
                placeholder="点击麦克风开始录音，或在此手动输入答案..."
                :disabled="answerResult !== null"
              />
              <el-button
                v-if="userAnswer && !answerResult"
                class="clear-btn"
                type="danger"
                link
                @click="clearText"
              >
                <el-icon><Delete /></el-icon>
                清空
              </el-button>
              <el-button
                v-if="hasFillerWords && !answerResult"
                class="filler-btn"
                type="warning"
                link
                @click="removeFillerWords"
              >
                消除语气词
              </el-button>
            </div>

          </div>

          <!-- 答题结果 -->
          <div v-if="answerResult" class="result-section">
            <el-divider>答题结果</el-divider>

            <div class="score-display">
              <span class="score-label">本题得分</span>
              <span v-if="answerResult.score === 0 && answerResult.comment === '评分中...'" class="score-value">
                评分中...
              </span>
              <span v-else class="score-value" :style="{ color: getScoreColor(answerResult.score) }">
                {{ answerResult.score }}
              </span>
            </div>

            <div class="result-item">
              <h4>总评</h4>
              <p>{{ answerResult.comment || 'AI评分中，请稍候...' }}</p>
            </div>

            <div v-if="answerResult.score > 0" class="result-item">
              <h4>正确点</h4>
              <p>{{ answerResult.correctPoint }}</p>
            </div>

            <div v-if="answerResult.score > 0" class="result-item">
              <h4>不足之处</h4>
              <p>{{ answerResult.errorPoint }}</p>
            </div>

            <div v-if="answerResult.score > 0" class="result-item">
              <h4>改进建议</h4>
              <p>{{ answerResult.suggestion }}</p>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div v-if="!answerResult" class="submit-section">
            <el-button
              type="primary"
              size="large"
              :loading="isSubmitting"
              @click="handleSubmit"
            >
              {{ isEvaluating ? 'AI 评分中...' : '提交答案' }}
            </el-button>
          </div>

          <div v-else class="next-section">
            <el-button
              type="success"
              size="large"
              :loading="isLoading"
              @click="handleNextQuestion"
            >
              {{ nextQuestion ? '下一题 (已就绪)' : '下一题' }}
            </el-button>
          </div>
        </el-card>
      </div>
    </div>

    <!-- 历史答题记录侧边栏 -->
    <div class="history-sidebar">
      <el-card class="history-card">
          <template #header>
            <div class="history-header">
              <span>历史答题记录</span>
              <div>
                <el-button link type="primary" size="small" @click="handleExport" :loading="isExporting">
                  导出
                </el-button>
                <el-button link type="primary" size="small" @click="loadHistoryRecords">
                  刷新
                </el-button>
              </div>
            </div>
          </template>

          <div v-if="isExporting" class="export-status">
            <el-progress :percentage="exportProgress" :status="exportStatus" />
            <div class="export-tip">{{ exportTip }}</div>
          </div>

          <div v-if="isHistoryLoading" class="history-loading">
            <el-icon class="loading"><Loading /></el-icon>
            加载中...
          </div>

          <div v-else-if="historyRecords.length === 0" class="history-empty">
            暂无历史记录
          </div>

          <div v-else class="history-list">
            <div
              v-for="record in historyRecords"
              :key="record.id"
              class="history-item"
              @click="selectedRecord = record"
            >
              <div class="history-item-header">
                <span class="history-question">{{ record.question.substring(0, 20) }}...</span>
                <el-tag
                  :type="record.score >= 80 ? 'success' : record.score >= 60 ? 'warning' : 'danger'"
                  size="small"
                >
                  {{ record.score || 0 }}分
                </el-tag>
              </div>
              <div class="history-item-time">
                {{ record.createTime ? new Date(record.createTime).toLocaleString() : '' }}
              </div>
            </div>
          </div>
        </el-card>
      </div>

      <!-- 答题详情弹窗 -->
      <el-dialog
        v-model="showRecordDetail"
        title="答题详情"
        width="600px"
      >
        <div v-if="selectedRecord" class="record-detail">
          <div class="detail-section">
            <h4>题目</h4>
            <p>{{ selectedRecord.question }}</p>
          </div>

          <div class="detail-section">
            <h4>你的答案</h4>
            <p>{{ selectedRecord.userAnswerText }}</p>
          </div>

          <div class="detail-section">
            <h4>评分</h4>
            <el-tag
              :type="selectedRecord.score >= 80 ? 'success' : selectedRecord.score >= 60 ? 'warning' : 'danger'"
              size="large"
            >
              {{ selectedRecord.score || 0 }}分
            </el-tag>
          </div>

          <div v-if="selectedRecord.comment" class="detail-section">
            <h4>评价</h4>
            <p>{{ selectedRecord.comment }}</p>
          </div>

          <div v-if="selectedRecord.correctPoint" class="detail-section">
            <h4>正确点</h4>
            <p>{{ selectedRecord.correctPoint }}</p>
          </div>

          <div v-if="selectedRecord.errorPoint" class="detail-section">
            <h4>错误点</h4>
            <p>{{ selectedRecord.errorPoint }}</p>
          </div>

          <div v-if="selectedRecord.suggestion" class="detail-section">
            <h4>建议</h4>
            <p>{{ selectedRecord.suggestion }}</p>
          </div>
        </div>
      </el-dialog>
    </div>
  </div>
</template>

<style scoped>
.interview-container {
  min-height: 100vh;
  padding: 20px;
  background: #f5f7fa;
}

.top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: white;
  padding: 16px 24px;
  border-radius: 12px;
  margin-bottom: 20px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.interview-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.target-name {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
}

.preload-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px;
  background: #f0f9eb;
  color: #67c23a;
  border-radius: 4px;
  margin-bottom: 16px;
  font-size: 14px;
}

.preload-tip .loading {
  animation: rotate 1s linear infinite;
}

@keyframes rotate {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.interview-content {
  display: flex;
  gap: 20px;
  max-width: 1400px;
  margin: 0 auto;
}

.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.history-sidebar {
  width: 280px;
  flex-shrink: 0;
}

.history-card {
  border-radius: 12px;
}

.history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.export-status {
  padding: 10px 0;
}

.export-tip {
  text-align: center;
  font-size: 12px;
  color: #666;
  margin-top: 8px;
}

.history-loading,
.history-empty {
  text-align: center;
  padding: 20px;
  color: #999;
}

.history-list {
  max-height: 500px;
  overflow-y: auto;
}

.history-item {
  padding: 12px;
  border-bottom: 1px solid #eee;
  cursor: pointer;
  transition: background 0.2s;
}

.history-item:hover {
  background: #f5f7fa;
}

.history-item-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.history-question {
  font-size: 13px;
  color: #333;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-item-time {
  font-size: 12px;
  color: #999;
}

.record-detail {
  padding: 10px;
}

.detail-section {
  margin-bottom: 16px;
}

.detail-section h4 {
  margin-bottom: 8px;
  color: #333;
  font-size: 14px;
}

.detail-section p {
  color: #666;
  line-height: 1.6;
  white-space: pre-wrap;
}

.question-section {
  margin-bottom: 20px;
}

.question-card {
  border-radius: 12px;
}

.question-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.question-label {
  font-size: 16px;
  font-weight: 600;
  color: #409eff;
}

.question-text {
  font-size: 20px;
  line-height: 1.8;
  color: #303133;
  min-height: 100px;
  padding: 15px 0;
}

.answer-card {
  border-radius: 12px;
}

.answer-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.answer-label {
  font-size: 18px;
  font-weight: 600;
  color: #67c23a;
}

/* 增大答案输入框字体 */
:deep(.el-textarea__inner) {
  font-size: 18px;
  line-height: 1.8;
}

.recording-controls {
  display: flex;
  align-items: center;
  gap: 12px;
}

.recording-tag {
  display: flex;
  align-items: center;
  gap: 6px;
}

.recording-dot {
  width: 8px;
  height: 8px;
  background: #f56c6c;
  border-radius: 50%;
  animation: pulse 1s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.answer-input {
  margin-bottom: 20px;
}

/* 实时识别显示 */
.real-time-box {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 8px;
  padding: 12px 16px;
  margin-bottom: 12px;
  color: white;
}

.real-time-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 8px;
  opacity: 0.9;
}

.listening-dot {
  width: 8px;
  height: 8px;
  background: #fff;
  border-radius: 50%;
  animation: pulse 1s infinite;
}

.real-time-text {
  font-size: 16px;
  line-height: 1.6;
  min-height: 24px;
  font-weight: 500;
}

.real-time-text .confirmed-text {
  color: #fff;
}

.real-time-text .interim-text {
  color: rgba(255, 255, 255, 0.7);
}

.answer-textarea-wrapper {
  position: relative;
}

.clear-btn {
  position: absolute;
  top: 8px;
  right: 8px;
}

.filler-btn {
  position: absolute;
  top: 8px;
  right: 70px;
}

:deep(.filler-word) {
  color: #e6a23c;
  font-weight: bold;
  background: #fdf6ec;
  padding: 0 2px;
  border-radius: 2px;
}

.speech-error {
  margin-top: 8px;
  padding: 8px 12px;
  background: #fef0f0;
  border-left: 3px solid #f56c6c;
  color: #f56c6c;
  font-size: 13px;
  border-radius: 4px;
}

.result-section {
  padding: 10px 0;
}

.score-display {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  margin-bottom: 24px;
  padding: 20px;
  background: #f5f7fa;
  border-radius: 8px;
}

.score-label {
  font-size: 16px;
  color: #606266;
}

.score-value {
  font-size: 48px;
  font-weight: 700;
}

.result-item {
  margin-bottom: 16px;
  padding: 12px;
  background: #f5f7fa;
  border-radius: 8px;
}

.result-item h4 {
  margin: 0 0 8px 0;
  color: #303133;
  font-size: 14px;
}

.result-item p {
  margin: 0;
  color: #606266;
  line-height: 1.6;
}

.submit-section,
.next-section {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}

.submit-section .el-button,
.next-section .el-button {
  width: 200px;
}

/* 面试总结样式 */
.summary-container {
  max-width: 800px;
  margin: 0 auto;
}

.summary-card {
  border-radius: 12px;
}

.summary-header {
  text-align: center;
}

.summary-header h2 {
  margin: 0;
  color: #303133;
}

.summary-content {
  padding: 10px 0;
}

.summary-stat {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}

.stat-item {
  text-align: center;
  padding: 16px;
  background: #f5f7fa;
  border-radius: 8px;
}

.stat-label {
  display: block;
  font-size: 12px;
  color: #909399;
  margin-bottom: 8px;
}

.stat-value {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
}

.stat-value.score {
  font-size: 24px;
}

.overall-comment {
  margin-bottom: 24px;
  padding: 16px;
  background: #ecf5ff;
  border-radius: 8px;
  border-left: 4px solid #409eff;
}

.overall-comment h4 {
  margin: 0 0 8px 0;
  color: #409eff;
}

.overall-comment p {
  margin: 0;
  color: #303133;
  line-height: 1.6;
}

.records-list h4 {
  margin: 0 0 12px 0;
  color: #303133;
}

.summary-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid #ebeef5;
}
</style>
