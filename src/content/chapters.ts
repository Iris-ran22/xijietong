// 系解通 · 章节树（按人卫《系统解剖学》第 10 版的体系：绪论 + 运动系统 + 内脏学 + 脉管系统 + 感觉器 + 神经系统 + 内分泌系统）
// 注意：目前是"工作版"目录，S5 整理真实内容时会对照你发的资料与教材目录逐节校对、调整节名。
import type { Chapter } from './types'

export const CHAPTERS: Chapter[] = [
  {
    id: 'ch1',
    title: '绪论',
    color: 'sky',
    sections: [{ id: 's1-1', title: '绪论' }],
  },
  {
    id: 'ch2',
    title: '运动系统',
    color: 'mint',
    sections: [
      { id: 's2-1', title: '骨学总论' },
      { id: 's2-2', title: '躯干骨' },
      { id: 's2-3', title: '颅骨' },
      { id: 's2-4', title: '附肢骨' },
      { id: 's2-5', title: '关节学总论' },
      { id: 's2-6', title: '躯干骨和颅骨的连结' },
      { id: 's2-7', title: '四肢骨的连结' },
      { id: 's2-8', title: '肌学总论' },
      { id: 's2-9', title: '头肌' },
      { id: 's2-10', title: '颈肌' },
      { id: 's2-11', title: '躯干肌' },
      { id: 's2-12', title: '上肢肌' },
      { id: 's2-13', title: '下肢肌' },
    ],
  },
  {
    id: 'ch3',
    title: '内脏学',
    color: 'coral',
    sections: [
      { id: 's3-0', title: '内脏学总论' },
      { id: 's3-1', title: '消化系统' },
      { id: 's3-2', title: '呼吸系统' },
      { id: 's3-3', title: '泌尿系统' },
      { id: 's3-4', title: '男性生殖系统' },
      { id: 's3-5', title: '女性生殖系统' },
      { id: 's3-6', title: '腹膜' },
    ],
  },
  {
    id: 'ch4',
    title: '脉管系统',
    color: 'pink',
    sections: [
      { id: 's4-1', title: '心血管系统总论' },
      { id: 's4-2', title: '心' },
      { id: 's4-3', title: '动脉' },
      { id: 's4-4', title: '静脉' },
      { id: 's4-5', title: '淋巴系统' },
    ],
  },
  {
    id: 'ch5',
    title: '感觉器',
    color: 'cream',
    sections: [
      { id: 's5-1', title: '视器' },
      { id: 's5-2', title: '前庭蜗器' },
    ],
  },
  {
    id: 'ch6',
    title: '神经系统',
    color: 'lavender',
    sections: [
      { id: 's6-1', title: '神经系统总论' },
      { id: 's6-2', title: '脊髓' },
      { id: 's6-3', title: '脑干' },
      { id: 's6-4', title: '小脑' },
      { id: 's6-5', title: '间脑' },
      { id: 's6-6', title: '端脑' },
      { id: 's6-7', title: '脑和脊髓的被膜、血管及脑脊液循环' },
      { id: 's6-8', title: '脊神经' },
      { id: 's6-9', title: '脑神经' },
      { id: 's6-10', title: '内脏神经系统' },
      { id: 's6-11', title: '神经系统的传导通路' },
    ],
  },
  {
    id: 'ch7',
    title: '内分泌系统',
    color: 'mint',
    sections: [{ id: 's7-1', title: '内分泌系统' }],
  },
  {
    // ch8 不是教材章节，是老师《人体解剖学实验任务单》的九个实验，按实验章节整理成"实验要点卡"
    id: 'ch8',
    title: '实验要点（实验任务单）',
    color: 'sky',
    sections: [
      { id: 's8-1', title: '实验一 · 骨学（中轴骨、附肢骨）' },
      { id: 's8-2', title: '实验二 · 关节学' },
      { id: 's8-3', title: '实验三 · 肌学' },
      { id: 's8-4', title: '实验四 · 消化系统' },
      { id: 's8-5', title: '实验五 · 呼吸、泌尿与生殖系统' },
      { id: 's8-6', title: '实验六 · 腹膜与心脏' },
      { id: 's8-7', title: '实验七 · 血管与淋巴系统' },
      { id: 's8-8', title: '实验八 · 内分泌系统与感觉器' },
      { id: 's8-9', title: '实验九 · 神经系统' },
    ],
  },
]
