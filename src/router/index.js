import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: () => import('@/views/home/Home.vue')
  },
  {
    path: '/resume-list',
    name: 'ResumeList',
    component: () => import('@/views/resume-list/ResumeList.vue')
  },
  {
    path: '/resume-result',
    name: 'ResumeResult',
    component: () => import('@/views/resume-result/ResumeResult.vue')
  },
  {
    path: '/interview',
    name: 'Interview',
    component: () => import('@/views/interview/Interview.vue')
  },
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: () => import('@/views/dashboard/Dashboard.vue')
  },
  {
    path: '/export-pdf',
    name: 'ExportPdf',
    component: () => import('@/views/export-pdf/ExportPdf.vue')
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
