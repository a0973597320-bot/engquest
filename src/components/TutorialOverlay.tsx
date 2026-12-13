import { useState } from 'react'
import { ChevronRight, Hand, HelpCircle, X } from 'lucide-react'
import { sfx } from '../utils/sfx'

export type GestureHint = 'tap' | 'hold' | 'swipe' | 'drag' | 'none'

export interface GuideStep {
  title: string
  text: string
  speaker: string
  avatarImg: string
  gesture?: GestureHint
  hintBadge?: string
}

interface InteractiveBannerProps {
  stepIndex: number
  totalSteps: number
  step: GuideStep
  /** 'action' waits for real user interaction (no Next button); 'info' shows Next/Finish button */
  mode: 'action' | 'info'
  /** Placement so the card never covers the active interactive control */
  position?: 'top' | 'bottom'
  nextLabel?: string
  onNext?: () => void
  onSkip: () => void
}

const GESTURE_LABEL: Record<Exclude<GestureHint, 'none'>, string> = {
  tap: '👆 點擊目標',
  hold: '👇 長按約 0.7 秒',
  swipe: '👉 滑動或連點 3 下',
  drag: '✊ 按住拖曳至目標',
}

/**
 * Non-blocking interactive tutorial coach bar.
 * Outer container is pointer-events-none so the player directly operates the real game elements!
 */
export function InteractiveTutorialBar({
  stepIndex,
  totalSteps,
  step,
  mode,
  position = 'bottom',
  nextLabel = '下一步',
  onNext,
  onSkip,
}: InteractiveBannerProps) {
  return (
    <div
      className={`pointer-events-none fixed inset-x-0 z-[88] mx-auto max-w-md px-3 ${
        position === 'top' ? 'safe-t top-12' : 'safe-b bottom-16'
      }`}
    >
      <div className="pointer-events-auto rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-3 shadow-2xl">
        <div className="flex items-start gap-2.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-[#E6D5C3] bg-[#FFF6E5] p-1">
            <img src={step.avatarImg} alt={step.speaker} className="h-full w-full object-contain" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-black text-[#9A5B25]">
                {step.speaker}・{step.title}
              </span>
              <span className="shrink-0 rounded-full bg-[#FFE8B6] px-2 py-0.5 text-[10px] font-black text-[#6B4E3D]">
                {stepIndex + 1}/{totalSteps}
              </span>
            </div>
            <p className="mt-1 text-xs font-bold leading-relaxed text-[#4A3728]">{step.text}</p>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              {step.gesture && step.gesture !== 'none' ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#D8BFA5] bg-[#FFF4DC] px-2.5 py-1 text-[10px] font-black text-[#8B4C12] motion-safe:animate-pulse">
                  <Hand size={12} /> {step.hintBadge || GESTURE_LABEL[step.gesture]}
                </span>
              ) : (
                <span className="text-[10px] font-bold text-[#8C7A6B]">練習模式・不扣次數不入帳</span>
              )}

              <div className="ml-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    sfx.click()
                    onSkip()
                  }}
                  className="min-h-[38px] rounded-xl border border-[#DFC7AE] bg-white px-2.5 text-[11px] font-black text-[#8C7A6B] active:scale-95"
                >
                  跳過教學
                </button>
                {mode === 'info' && onNext && (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click()
                      onNext()
                    }}
                    className="inline-flex min-h-[38px] items-center gap-0.5 rounded-xl border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFE082] px-3 text-[11px] font-black text-[#4A3728] active:translate-y-0.5"
                  >
                    {nextLabel} <ChevronRight size={13} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

interface ModalGuideProps {
  title: string
  steps: GuideStep[]
  onComplete: () => void
  onSkip: () => void
}

/**
 * Reusable short guided modal tutorial for non-interactive scenes (Village, Room, Shop, Battle, Dining, Mistakes, Food Spring).
 */
export function TutorialModalGuide({ title, steps, onComplete, onSkip }: ModalGuideProps) {
  const [idx, setIdx] = useState(0)
  const step = steps[idx] ?? steps[0]
  const isLast = idx >= steps.length - 1

  return (
    <div className="fade-in fixed inset-0 z-[105] flex items-center justify-center bg-black/50 p-5 backdrop-blur-[1px]">
      <div className="voucher-slide-in w-full max-w-[330px] rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-4 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-black text-[#4A3728]">
            <HelpCircle size={16} className="text-[#C86428]" />
            <span>{title}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-[#FFE8B6] px-2 py-0.5 text-[10px] font-black text-[#6B4E3D]">
              {idx + 1}/{steps.length}
            </span>
            <button
              type="button"
              aria-label="跳過教學"
              onClick={() => {
                sfx.click()
                onSkip()
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#DFC7AE] bg-white text-[#5C4D44]"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3 rounded-2xl border-2 border-[#E6D5C3] bg-[#FFF8EC] p-3">
          <img src={step.avatarImg} alt={step.speaker} className="h-16 w-16 shrink-0 object-contain" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-black text-[#9A5B25]">
              {step.speaker}・{step.title}
            </div>
            <p className="mt-1 text-xs font-bold leading-relaxed text-[#4A3728]">{step.text}</p>
          </div>
        </div>

        {/* Step dots */}
        <div className="mt-3 flex justify-center gap-1.5">
          {steps.map((_, i) => (
            <span
              key={i}
              className={`h-2 rounded-full transition-all ${
                i === idx ? 'w-5 bg-[#D96B27]' : i < idx ? 'w-2 bg-[#A5D6A7]' : 'w-2 bg-[#E6D5C3]'
              }`}
            />
          ))}
        </div>

        <div className="mt-3.5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.click()
              onSkip()
            }}
            className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#DFC7AE] bg-white px-3.5 text-xs font-black text-[#8C7A6B] active:translate-y-0.5 active:border-b-2"
          >
            跳過
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click()
              if (isLast) onComplete()
              else setIdx((n) => n + 1)
            }}
            className="min-h-[44px] flex-1 rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFE082] px-4 text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
          >
            {isLast ? '我知道了！開始吧 ✨' : '下一步 ▶'}
          </button>
        </div>
      </div>
    </div>
  )
}
