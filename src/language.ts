import { createContext, useContext } from 'react'
import { months, chineseMonths } from './game'

export const Chinese = createContext(false)

export function useLanguage() {
  const zh = useContext(Chinese)
  return { zh, months: zh ? chineseMonths : months }
}

export function initialChinese() {
  const lang = new URLSearchParams(location.hash.slice(1)).get('lang')
  if (lang) return lang === 'zh'
  try {
    return localStorage.getItem('language') === 'zh'
  } catch {
    return false
  }
}
