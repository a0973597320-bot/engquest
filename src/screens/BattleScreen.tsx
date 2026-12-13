import { useEffect, useMemo, useRef, useState } from 'react'
import { Volume2, X } from 'lucide-react'
import type { Chapter, ItemKey, Question, StageNo } from '../types'
import { useGame, ITEM_INFO, WEAPON_INFO } from '../store/GameContext'
import { getCharacter } from '../data/characters'
import { VTYPES, buildBossDeck, buildVocabQuestion, formatPos, fullSentence, isCorrect, shuffle } from '../engine/questions'
import QuestionView from '../components/QuestionView'
import { Celebrate, ComboBadge, ComboStars, HachiwareCutIn, Hearts, HeroView, MonsterView, comboTier, getBossImage, type FxItem } from '../components/BattleFx'
import { MIMIC_IDS, MONSTER_NAMES, isMonsterId } from '../components/ChiikawaMonsters'
import StoryDialog, { type StoryLine } from '../components/StoryDialog'
import WrongCard from '../components/WrongCard'
import { SpeakBtns } from '../components/Speak'
import { sfx } from '../utils/sfx'
import { speak, initSpeech } from '../utils/speech'

export type BattleConfig = { type: 'stage'; chapterId: string; stage: StageNo } | { type: 'revenge'; deck: Question[]; label: string }

interface Wrong {
  q: Question
  picked: string
}

const STAGE_RANGE: Record<number, [number, number]> = { 1: [0, 10], 2: [10, 20], 4: [20, 30] }

function getBattleBg(mode: 'noob' | 'toeic', chapter: Chapter | undefined, isBig: boolean): string {
  if (mode === 'toeic') return '/assets/scenes/battle_exam.png'
  if (chapter?.index === 11 || /海邊|島嶼/.test(chapter?.title ?? '')) return '/assets/scenes/battle_beach.png'
  if (chapter?.index === 12 || /洞窟|蘑菇/.test(chapter?.title ?? '')) return '/assets/scenes/battle_cave.png'
  if (chapter?.index === 13) return '/assets/scenes/battle_forest.png'
  if (
    chapter?.index === 14 ||
    chapter?.index === 2 ||
    chapter?.index === 3 ||
    isBig ||
    /夜|惡夢|怪歌聲|奇美拉|危險/.test(chapter?.title ?? '')
  ) {
    return '/assets/scenes/battle_night.png'
  }
  return '/assets/scenes/battle_forest.png'
}

export default function BattleScreen({
  config,
  onExit,
  onRetry,
  onGoMistakes,
}: {
  config: BattleConfig
  onExit: () => void
  onRetry: () => void
  onGoMistakes?: () => void
}) {
  const g = useGame()
  const { save, content } = g
  const chapter: Chapter | undefined = config.type === 'stage' ? content.chapters.find((c) => c.id === config.chapterId) : undefined
  const stage = config.type === 'stage' ? config.stage : 0
  const isBoss = config.type === 'stage' && (stage === 3 || stage === 5)
  const isBig = stage === 5
  const activeCharId = save.activeCharacter ?? (save.hero === 'usagi' ? 'usagi' : 'chiikawa')
  const activeChar = getCharacter(activeCharId)
  const maxHearts = (isBig ? 4 : 3) + (activeCharId === 'kurimanju' ? 1 : 0)
  const bossMax = isBig ? 160 : 100
  const mode = chapter?.mode ?? save.mode
  const modePool = useMemo(() => content.vocab.filter((v) => v.mode === mode), [content, mode])
  const weapon = save.equippedWeapon ?? 'wood'
  // Snapshot whether this stage was already cleared before battle starts (replay -> 30% reward)
  const [isReplay] = useState(
    () => config.type === 'stage' && ((save.stars[config.chapterId]?.[config.stage - 1] ?? 0) > 0),
  )

  const words = useMemo(() => {
    if (!chapter || isBoss) return []
    const [a, b] = STAGE_RANGE[stage]
    return chapter.wordIds.slice(a, b).map((id) => content.vocabById.get(id)!).filter(Boolean)
  }, [chapter, stage, isBoss, content])

  const bossDeck = useRef<{ deck: Question[]; refill: () => Question[] } | null>(null)
  const revengeMons = useMemo(() => (config.type === 'revenge' ? config.deck.map((_, i) => MIMIC_IDS[i % MIMIC_IDS.length]) : []), [config])

  const total = config.type === 'revenge' ? config.deck.length : isBoss ? 0 : words.length

  // ---- state ----
  const [phase, setPhase] = useState<'intro' | 'fight' | 'outro' | 'result'>('intro')
  const [hearts, setHearts] = useState(maxHearts)
  const [combo, setCombo] = useState(0)
  const [maxCombo, setMaxCombo] = useState(0)
  const [broken, setBroken] = useState(0)
  const [heartBreak, setHeartBreak] = useState(0)
  const [totalDmg, setTotalDmg] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [coinsGained, setCoinsGained] = useState(0)
  const [wrongs, setWrongs] = useState<Wrong[]>([])
  const newWordsRef = useRef<Set<string>>(new Set())
  const [idx, setIdx] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [q, setQ] = useState<Question | null>(null)
  const [qKey, setQKey] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [lastCorrect, setLastCorrect] = useState(false)
  const [bossHp, setBossHp] = useState(bossMax)
  const [raged, setRaged] = useState(false)
  const [deckIdx, setDeckIdx] = useState(0)
  const [eliminated, setEliminated] = useState<Set<string>>(new Set())
  const [hint, setHint] = useState<string | null>(null)
  const [doubleOn, setDoubleOn] = useState(false)
  const [dead, setDead] = useState(false)
  const [monHitVisual, setMonHitVisual] = useState(false)
  const [killKey, setKillKey] = useState(0)
  const [hitKey, setHitKey] = useState(0)
  const [slashKey, setSlashKey] = useState(0)
  const [enterKey, setEnterKey] = useState(0)
  const [heroAtkKey, setHeroAtkKey] = useState(0)
  const [heroHurtKey, setHeroHurtKey] = useState(0)
  const [heroCheerKey, setHeroCheerKey] = useState(0)
  const [heroSkillKey, setHeroSkillKey] = useState(0)
  const [comboStarKey, setComboStarKey] = useState(0)
  const [wrongFlash, setWrongFlash] = useState(false)
  const [cutIn, setCutIn] = useState<{ key: number; label: string } | null>(null)
  const [heroBubble, setHeroBubble] = useState<string | null>(null)
  const [freeHintLeft, setFreeHintLeft] = useState(activeCharId === 'hachiware' ? 1 : 0)
  const [momongaDodgeLeft, setMomongaDodgeLeft] = useState(activeCharId === 'momonga' ? 1 : 0)
  const [bonusSummary, setBonusSummary] = useState<string | null>(null)
  const coinsRef = useRef(0)
  const bubbleTimer = useRef<number | undefined>(undefined)
  const [items, setItems] = useState<FxItem[]>([])
  const [shake, setShake] = useState('')
  const [hurt, setHurt] = useState(0)
  const [rageFlash, setRageFlash] = useState(0)
  const [blast, setBlast] = useState(0)
  const [rageMsg, setRageMsg] = useState('')
  const [gameOverModal, setGameOverModal] = useState(false)
  const [won, setWon] = useState<boolean | null>(null)
  const [stars, setStars] = useState(0)
  const [revived, setRevived] = useState(0)
  const [showQuit, setShowQuit] = useState(false)
  const fxId = useRef(0)
  const finalized = useRef(false)
  const dmgBonusCoins = useRef(0)
  const quoteIdxRef = useRef(0)

  const pickAttackQuote = () => {
    const arr = activeChar.quotes.attack
    const qText = arr[quoteIdxRef.current % arr.length]
    quoteIdxRef.current += 1
    return qText
  }

  const spawn = (kind: FxItem['kind'], text: string, crit = false) => {
    const id = ++fxId.current
    setItems((l) => [...l, { id, kind, text, crit }])
    window.setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), 1100)
  }
  const doShake = (cls: string, ms = 320) => {
    setShake(cls)
    window.setTimeout(() => setShake(''), ms)
  }
  const triggerCutIn = (label: string) => {
    const key = Date.now()
    setCutIn({ key, label })
    window.setTimeout(() => setCutIn((cur) => (cur?.key === key ? null : cur)), 1300)
  }
  const sayBubble = (text: string, ms = 1800) => {
    window.clearTimeout(bubbleTimer.current)
    setHeroBubble(text)
    bubbleTimer.current = window.setTimeout(() => setHeroBubble(null), ms)
  }

  const bossObj = chapter && isBoss ? (isBig ? chapter.big : chapter.mini) : undefined
  const bossImgNormal = bossObj ? getBossImage(bossObj.emoji, isBig, false) : undefined
  const bossImgCurrent = bossObj ? getBossImage(bossObj.emoji, isBig, raged) : undefined

  // ---- story ----
  const intro: StoryLine[] = useMemo(() => {
    if (config.type === 'revenge') return []
    if (!chapter) return []
    if (isBoss) {
      const b = isBig ? chapter.big : chapter.mini
      if (isBig) {
        return [
          { emoji: '💧', img: '/assets/characters/chiikawa_nervous.png', name: '吉伊卡哇', text: '嗚…咿…！好可怕的大傢伙…可是為了報酬要加油…！' },
          { emoji: '✨', img: '/assets/characters/usagi.png', name: '烏薩奇', text: '呀哈—！嗚啦！！（拿好討伐棒衝過去！）' },
          { emoji: b.emoji, img: bossImgNormal, name: b.name, text: b.taunt },
        ]
      }
      return [{ emoji: b.emoji, img: bossImgNormal, name: b.name, text: b.taunt }]
    }
    if (stage === 1) {
      const speakerImg = (txt: string) => {
        if (txt.startsWith('獅薩') || txt.startsWith('風獅爺')) return { img: '/assets/characters/shisa.png', name: '獅薩' }
        if (txt.startsWith('栗子饅頭')) return { img: '/assets/characters/kurimanju.png', name: '栗子饅頭' }
        if (txt.startsWith('海獺師父')) return { img: '/assets/characters/rakko.png', name: '海獺師父' }
        if (txt.startsWith('古本屋')) return { img: '/assets/characters/furuhonya.png', name: '古本屋' }
        if (txt.startsWith('烏薩奇')) return { img: '/assets/characters/usagi.png', name: '烏薩奇' }
        if (txt.startsWith('吉伊')) return { img: '/assets/characters/chiikawa.png', name: '吉伊卡哇' }
        return { img: '/assets/characters/hachiware_charge.png', name: '小八貓' }
      }
      return chapter.intro.map((t) => {
        const sp = speakerImg(t)
        return { emoji: '✨', img: sp.img, name: sp.name, text: t }
      })
    }
    return []
  }, [config, chapter, isBoss, isBig, stage, bossImgNormal])

  const outro: StoryLine[] = useMemo(() => {
    if (!chapter || !isBoss) return []
    const b = isBig ? chapter.big : chapter.mini
    return [
      { emoji: b.emoji, img: bossImgNormal, name: b.name, text: b.defeat },
      { emoji: '🎉', img: '/assets/characters/chiikawa.png', name: '吉伊卡哇', text: '哇——！討伐成功了！領取報酬吃拉麵囉！' },
    ]
  }, [chapter, isBoss, isBig, bossImgNormal])

  // ---- question builders ----
  const makeSmallQ = (i: number, att: number): Question => {
    const w = words[i]
    return buildVocabQuestion(w, modePool, VTYPES[(i + att) % 3])
  }

  const startFight = () => {
    initSpeech()
    setPhase('fight')
    sfx.playVoice('start')
    triggerCutIn('討伐開始！衝啊!!')
    if (config.type === 'revenge') {
      setQ(config.deck[0])
    } else if (isBoss && chapter) {
      sfx.bossIntro()
      const size = isBig ? 14 : 10
      bossDeck.current = buildBossDeck(chapter, content.vocabById, modePool, save.unlocked, save.mistakes, size)
      setQ(bossDeck.current.deck[0])
    } else setQ(makeSmallQ(0, 0))
    setQKey((k) => k + 1)
  }

  useEffect(() => {
    if (phase === 'intro' && (intro.length === 0 || save.settings.autoSkipStory)) startFight()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- answer ----
  const answer = (p: string) => {
    if (!q || picked !== null || phase !== 'fight') return
    initSpeech()
    const ok = isCorrect(q, p)
    const revenge = config.type === 'revenge'

    // Momonga passive: first wrong answer in battle -> tantrum, 0 HP lost, retry same question!
    if (!ok && activeCharId === 'momonga' && momongaDodgeLeft > 0) {
      setMomongaDodgeLeft(0)
      setHeroSkillKey((k) => k + 1)
      window.setTimeout(() => setHeroSkillKey(0), 350)
      sfx.heal()
      sayBubble(activeChar.quotes.passive, 2200)
      spawn('pop', '快誇我可愛ッ！重答！')
      return
    }

    setPicked(p)
    setLastCorrect(ok)
    if (ok) {
      setCorrectCount((c) => c + 1)
      const nc = combo + 1
      setCombo(nc)
      setMaxCombo((m) => Math.max(m, nc))
      setBroken(0)
      setWrongFlash(false)
      setHeroHurtKey(0)
      setHeroAtkKey((k) => k + 1)
      window.setTimeout(() => setHeroAtkKey(0), 330)
      const crit = nc >= 3
      const isMilestone = nc === 3 || nc === 5 || nc === 10
      const usagiPassiveCrit = activeCharId === 'usagi' && Math.random() < 0.25
      const isCritHit = crit || usagiPassiveCrit
      const isFinalSmallKill = !isBoss && idx + 1 >= total

      if (isMilestone) {
        setComboStarKey((k) => k + 1)
        window.setTimeout(() => {
          setHeroCheerKey((k) => k + 1)
          window.setTimeout(() => setHeroCheerKey(0), 330)
        }, 160)
      }

      // Only play character voice / show speech bubble on special moments
      // (3/5/10 Combo milestones, Usagi passive crit, or final/boss defeat) — never spam on normal hits.
      if (nc === 5) {
        triggerCutIn('🔥 幹勁全開!! 衝啊!!')
        sfx.playVoice('hachiware_cutin')
        sayBubble(pickAttackQuote())
      } else if (usagiPassiveCrit) {
        sfx.playVoice('usagi_crit')
        sayBubble(activeChar.quotes.passive)
      } else if (isMilestone || isFinalSmallKill) {
        if (activeCharId === 'usagi') sfx.playVoice('usagi_ok')
        else if (activeCharId === 'chiikawa') sfx.playVoice('chiikawa_ok')
        sayBubble(pickAttackQuote())
      }

      const itemMult = doubleOn ? 2 : 1
      const usagiMult = usagiPassiveCrit ? 2 : 1
      const momongaMult = activeCharId === 'momonga' && nc >= 3 ? 1.15 : 1
      const rakkoMult = activeCharId === 'rakko' && isBoss ? 1.25 : 1
      const totalMult = itemMult * usagiMult * momongaMult * rakkoMult
      setDoubleOn(false)
      setSlashKey((k) => k + 1)
      setHitKey((k) => k + 1)
      setMonHitVisual(true)
      sfx.hit(nc)
      if (isCritHit) sfx.crit()

      // Furuhonya passive: +3 bonus coins on newly learned or unmastered vocab
      const isNewOrWeak =
        (q.wordId && !save.unlocked[q.wordId]) ||
        (!!save.mistakes[q.id] && !save.mistakes[q.id].mastered)
      if (activeCharId === 'furuhonya' && isNewOrWeak) {
        gain(3)
        sayBubble(activeChar.quotes.passive, 2000)
      }

      if (q.wordId && !isBoss && !revenge) {
        if (!save.unlocked[q.wordId]) newWordsRef.current.add(q.wordId)
        g.unlockWord(q.wordId)
      }
      if (revenge) g.recordRevengeCorrect(q)
      const coinMult = revenge ? 2 : 1
      if (isBoss) {
        window.setTimeout(() => setMonHitVisual(false), 320)
        const dmg = Math.round((15 + 3 * (nc - 1)) * totalMult)
        const nhp = Math.max(0, bossHp - dmg)
        setBossHp(nhp)
        setTotalDmg((t) => t + Math.min(dmg, bossHp))
        spawn('dmg', String(dmg), isCritHit)
        if (usagiPassiveCrit) {
          spawn('pop', 'ヤハ！暴擊！')
          doShake('shake')
        } else if (crit) {
          spawn('pop', activeCharId === 'rakko' ? '看準破綻，斬！' : '✨ 漂亮一擊!!')
          doShake('shake')
        }
        const c = (3 + (isCritHit ? 2 : 0)) * coinMult
        gain(c)
        if (nhp === 0) {
          setDead(true)
          setKillKey((k) => k + 1)
          setBlast((k) => k + 1)
          sfx.kill(nc)
          if (activeCharId === 'usagi') sfx.playVoice('usagi_crit')
          else if (activeCharId === 'chiikawa') sfx.playVoice('chiikawa_ok')
          sayBubble(pickAttackQuote())
          window.setTimeout(() => sfx.coin(), 200)
          gain(20)
          spawn('coin', '20')
          doShake('rage-shake', 800)
        } else if (isBig && !raged && nhp / bossMax < 0.5) {
          setRaged(true)
          setRageMsg(chapter!.big.rage)
          setRageFlash((k) => k + 1)
          sfx.rage()
          doShake('rage-shake', 800)
          window.setTimeout(() => setRageMsg(''), 2500)
        }
      } else {
        const dmg = Math.round((20 + nc * 3) * totalMult)
        setTotalDmg((t) => t + dmg)
        spawn('dmg', String(dmg), isCritHit)
        const c = (5 + (isCritHit ? 3 + Math.min(nc, 10) : 0)) * coinMult
        gain(c)
        spawn('coin', String(c))
        sfx.kill(nc)
        window.setTimeout(() => sfx.coin(), 150)
        if (usagiPassiveCrit) {
          spawn('pop', 'ヤハ！暴擊！')
          doShake('shake')
        } else if (crit) {
          spawn('pop', '超・大討伐!!')
          doShake('shake')
        }
        window.setTimeout(() => {
          setMonHitVisual(false)
          setDead(true)
          setKillKey((k) => k + 1)
        }, 150)
      }
    } else {
      setCombo(0)
      if (combo > 0) setBroken((b) => b + 1)
      // Chiikawa passive: 30% chance to dodge heart loss
      const chiikawaDodged = activeCharId === 'chiikawa' && Math.random() < 0.3
      if (chiikawaDodged) {
        setHeroSkillKey((k) => k + 1)
        window.setTimeout(() => setHeroSkillKey(0), 350)
        sfx.heal()
        sayBubble(activeChar.quotes.passive, 2200)
        spawn('pop', 'わァ…躲開了！')
      } else {
        setHearts((h) => Math.max(0, h - 1))
        setHeartBreak((k) => k + 1)
        setHurt((k) => k + 1)
        setHeroAtkKey(0)
        setHeroHurtKey((k) => k + 1)
        setWrongFlash(true)
        window.setTimeout(() => setHeroHurtKey(0), 330)
        doShake('shake-x', 320)
        sfx.hurt()
        sfx.playVoice(activeCharId === 'usagi' ? 'usagi_fail' : 'chiikawa_fail')
        sayBubble(activeChar.quotes.fail, 1800)
        if (save.settings.vibrate ?? true) {
          try {
            navigator.vibrate?.(80)
          } catch {
            /* ignore */
          }
        }
      }
      setWrongs((w) => [...w, { q, picked: p }])
      g.recordMistake(q, p)
    }
    if (save.settings.autoSpeak && q.skill === 'grammar') window.setTimeout(() => speak(fullSentence(q)), 500)
  }

  function gain(c: number) {
    const actual = isReplay ? Math.max(1, Math.round(c * 0.3)) : c
    coinsRef.current += actual
    setCoinsGained((x) => x + actual)
    g.addCoins(actual)
  }

  // ---- progression ----
  const onNext = () => {
    if (hearts <= 0 && !lastCorrect) {
      sfx.defeat()
      sfx.playVoice('defeat')
      setGameOverModal(true)
      return
    }
    advance()
  }

  const advance = () => {
    setPicked(null)
    setEliminated(new Set())
    setHint(null)
    setDead(false)
    setMonHitVisual(false)
    setWrongFlash(false)
    if (config.type === 'revenge') {
      const ni = idx + 1
      if (ni >= config.deck.length) return finish(true)
      setIdx(ni)
      setQ(config.deck[ni])
      setEnterKey((k) => k + 1)
    } else if (isBoss) {
      if (lastCorrect && bossHp <= 0) return finish(true)
      let ni = deckIdx + 1
      const d = bossDeck.current!
      if (ni >= d.deck.length) {
        d.deck = d.refill()
        ni = 0
      }
      setDeckIdx(ni)
      setQ(d.deck[ni])
    } else {
      if (lastCorrect) {
        const ni = idx + 1
        if (ni >= words.length) return finish(true)
        setIdx(ni)
        setAttempt(0)
        setQ(makeSmallQ(ni, 0))
        setEnterKey((k) => k + 1)
      } else {
        const na = attempt + 1
        setAttempt(na)
        setQ(makeSmallQ(idx, na))
      }
    }
    setQKey((k) => k + 1)
  }

  const finish = (win: boolean) => {
    if (finalized.current) return
    finalized.current = true
    setWon(win)
    const wc = wrongs.length
    const st = win ? (wc === 0 ? 3 : wc <= 2 ? 2 : 1) : 0
    setStars(st)
    if (win) {
      sfx.victory()
      const clearReward = config.type === 'revenge' ? 20 : 15 + st * 5
      gain(clearReward)
      if (activeCharId === 'usagi') {
        const extra = Math.floor(Math.random() * 9)
        if (extra > 0) {
          gain(extra)
          setBonusSummary(`🐰 烏薩奇「ヤハ！」過關額外撿到 +${extra} 報酬！`)
        }
      } else if (activeCharId === 'shisa') {
        const extra = Math.max(1, Math.round(coinsRef.current * 0.25))
        gain(extra)
        setBonusSummary(`🦁 獅薩「超級打工人」結算額外 +25%（+${extra} 報酬）！`)
      }
      if (config.type === 'stage') g.setStars(config.chapterId, stage, st)
    } else {
      sfx.defeat()
      sfx.playVoice('defeat')
    }
    g.touchStreak()
    window.setTimeout(() => g.syncLeaderboard(), 300)
    if (win && outro.length && !save.settings.autoSkipStory) setPhase('outro')
    else setPhase('result')
  }

  const revive = () => {
    const cost = 50
    if (!g.spendCoins(cost)) return
    sfx.heal()
    setRevived((r) => r + 1)
    setHearts(Math.min(2, maxHearts))
    setGameOverModal(false)
    advance()
  }

  // ---- items ----
  const useBattleItem = (k: ItemKey) => {
    if (!q || phase !== 'fight') return
    if (save.items[k] <= 0) return
    if (k === 'heal') {
      if (hearts >= maxHearts || hearts <= 0) return
      g.useItem('heal')
      const healAmt = activeCharId === 'kurimanju' ? 2 : 1
      setHearts(Math.min(maxHearts, hearts + healAmt))
      if (activeCharId === 'kurimanju') sayBubble(activeChar.quotes.passive, 2000)
      sfx.heal()
      return
    }
    if (picked !== null) return
    if (k === 'fifty') {
      if (q.kind !== 'choice' || eliminated.size > 0) return
      const wrong = shuffle((q.options || []).filter((o) => o !== q.answer)).slice(0, 2)
      if (wrong.length < 2) return
      g.useItem('fifty')
      setEliminated(new Set(wrong))
      sfx.heal()
    } else if (k === 'hint') {
      if (hint) return
      g.useItem('hint')
      setHint(q.hint || (q.skill === 'grammar' ? '看空格前後的字，想想哪個放進去最自然。' : q.skill === 'listening' ? '先抓關鍵字：人、事、時間、地點。' : '先看問題問什麼，再回文章找對應的句子。'))
      sfx.heal()
    } else if (k === 'double') {
      if (doubleOn) return
      g.useItem('double')
      setDoubleOn(true)
      sfx.buy()
    }
  }

  const useHachiwareFreeHint = () => {
    if (!q || phase !== 'fight' || picked !== null || freeHintLeft <= 0 || hint) return
    setFreeHintLeft(0)
    setHint(q.hint || (q.skill === 'grammar' ? '看空格前後的字，想想哪個放進去最自然。' : q.skill === 'listening' ? '先抓關鍵字：人、事、時間、地點。' : '先看問題問什麼，再回文章找對應的句子。'))
    sayBubble(activeChar.quotes.passive, 2200)
    sfx.heal()
  }

  // ---- render helpers ----
  const monsterEmoji = config.type === 'revenge' ? revengeMons[idx] : isBoss ? (isBig ? chapter!.big.emoji : chapter!.mini.emoji) : chapter!.monsters[idx % chapter!.monsters.length]
  const monsterLabel = isBoss ? (isBig ? chapter!.big.name : chapter!.mini.name) : isMonsterId(monsterEmoji) ? MONSTER_NAMES[monsterEmoji] : '擬態怪'
  const tier = comboTier(combo)
  const title = config.type === 'revenge' ? `⚔️ ${config.label}` : `${chapter!.title}・第 ${stage} 關${isBoss ? (isBig ? '（大 Boss）' : '（小 Boss）') : ''}`
  const isNervous = hearts <= 1 || wrongFlash
  const battleBg = getBattleBg(mode, chapter, isBig)
  const isStoryPhase = (phase === 'intro' && intro.length > 0) || phase === 'outro'

  if (phase === 'result')
    return (
      <ResultView
        won={!!won}
        stars={stars}
        coins={coinsGained}
        maxCombo={maxCombo}
        dmg={totalDmg}
        correctCount={correctCount}
        newWordsCount={newWordsRef.current.size}
        wrongs={wrongs}
        title={title}
        revenge={config.type === 'revenge'}
        isReplay={isReplay}
        bonusSummary={bonusSummary}
        onRetry={onRetry}
        onExit={onExit}
        onGoMistakes={onGoMistakes}
      />
    )

  if (isStoryPhase) {
    return (
      <div className="relative flex h-full flex-col overflow-hidden bg-ink">
        {phase === 'outro' && <Celebrate />}
        {phase === 'intro' && intro.length > 0 && (
          <StoryDialog lines={intro} bgImg={battleBg} tone={isBoss ? 'boss' : 'normal'} onDone={startFight} />
        )}
        {phase === 'outro' && (
          <StoryDialog lines={outro} bgImg={battleBg} onDone={() => setPhase('result')} />
        )}
      </div>
    )
  }

  return (
    <div className={`relative flex h-full flex-col overflow-hidden ${mode === 'noob' ? 'bg-rpg' : 'bg-rpg-toeic'} ${shake === 'shake-x' ? 'shake-x' : ''}`}>
      {hurt > 0 && <div key={'hv' + hurt} className="hurt-vignette" />}
      {rageFlash > 0 && <div key={'rf' + rageFlash} className="rage-flash" />}
      {blast > 0 && <div key={'bl' + blast} className="white-blast" />}
      {cutIn && <HachiwareCutIn key={cutIn.key} label={cutIn.label} />}

      {/* Full-bleed top battle stage with clean natural scenery */}
      <div
        className={`relative w-full shrink-0 overflow-hidden rounded-b-[1.75rem] border-b-2 border-[#6B4E3D]/30 shadow-md ${shake === 'shake' ? 'shake' : ''} ${shake === 'rage-shake' ? 'rage-shake' : ''} ${raged ? 'rage-frame' : combo >= 10 ? 'frame-neon' : combo >= 5 ? 'frame-fire' : ''}`}
      >
        <img
          src={battleBg}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom"
        />
        {/* Gentle top-only gradient so HUD text & hearts stay crisp without washing out scenery */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-24"
          style={{ background: 'linear-gradient(180deg, rgba(22,18,28,0.48) 0%, rgba(22,18,28,0.16) 65%, rgba(0,0,0,0) 100%)' }}
        />

        {/* Top bar integrated into stage — protected by iPhone Safe Area */}
        <div className="safe-t relative z-10 flex items-center gap-2 px-3 pb-1">
          <button
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-[2px] active:scale-95"
            onClick={() => setShowQuit(true)}
            aria-label="離開"
          >
            <X size={19} />
          </button>
          <div
            className="min-w-0 flex-1 truncate text-xs font-black text-white"
            style={{ textShadow: '0 1px 3px rgba(0,0,0,0.75)' }}
          >
            {title}
          </div>
          <Hearts hp={hearts} max={maxHearts} breaking={heartBreak} />
        </div>

        {/* Monster HP / Stage progress bar */}
        {isBoss ? (
          <div className="relative z-10 px-3 pt-0.5">
            <div className="flex items-center justify-between text-[11px] font-black text-white" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}>
              <span className={raged ? 'text-rose-200' : ''}>{raged ? '😡 ' : ''}{monsterLabel}</span>
              <span>{bossHp}/{bossMax} HP</span>
            </div>
            <div className="mt-1 h-3 overflow-hidden rounded-full border border-white/40 bg-black/45">
              <div
                className={`h-full rounded-full transition-all duration-300 ${raged ? 'bg-gradient-to-r from-rose-500 to-orange-400' : 'bg-gradient-to-r from-[#A5D6A7] to-[#66BB6A]'}`}
                style={{ width: `${(bossHp / bossMax) * 100}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="relative z-10 px-3 pt-0.5 text-right text-[11px] font-black text-white" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}>
            <span className="mr-2 text-[#FFE8F0]">{monsterLabel}</span>
            {config.type === 'revenge' ? `討伐 ${Math.min(idx + 1, total)} / ${total}` : `第 ${idx + 1} / ${total} 隻`}
            <div className="mt-1 flex justify-end gap-1">
              {Array.from({ length: total }, (_, i) => (
                <span
                  key={i}
                  className={`h-1.5 w-4 rounded-full shadow-sm ${i < idx ? 'bg-[#A5D6A7]' : i === idx ? 'bg-[#FFE082]' : 'bg-black/35'}`}
                />
              ))}
            </div>
          </div>
        )}

        <ComboBadge combo={combo} broken={broken} />
        <ComboStars burstKey={comboStarKey} />
        {rageMsg && <div className="fade-in absolute inset-x-3 top-20 z-30 rounded-xl bg-rose-700/90 px-3 py-1.5 text-center text-xs font-black text-white shadow-lg">😡 {rageMsg}</div>}

        {/* Characters standing naturally on ground with elliptical shadows */}
        <div className="relative z-10 flex items-end justify-between px-3 pb-1.5 pt-2">
          <HeroView
            characterId={activeCharId}
            attackKey={heroAtkKey}
            hurtKey={heroHurtKey}
            cheerKey={heroCheerKey}
            skillKey={heroSkillKey}
            nervous={isNervous}
            bubble={heroBubble}
          />
          <MonsterView
            emoji={monsterEmoji}
            bossImg={bossImgCurrent}
            boss={isBoss}
            dead={dead}
            hitVisual={monHitVisual}
            killKey={killKey}
            hitKey={hitKey}
            slashKey={slashKey}
            enterKey={enterKey}
            rage={raged}
            weapon={weapon}
            items={items}
          />
        </div>

        {/* Slim translucent equipment & skill status bar */}
        <div className="relative z-10 flex items-center justify-between gap-1 bg-black/45 px-3 py-1 text-[10px] text-white backdrop-blur-[2px]">
          <span className="truncate font-bold text-[#FFE082]">
            {WEAPON_INFO[weapon].icon} {WEAPON_INFO[weapon].name}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            {activeCharId === 'hachiware' && (
              <button
                onClick={useHachiwareFreeHint}
                disabled={freeHintLeft <= 0 || picked !== null || !!hint}
                className={`rounded-full px-2 py-0.5 font-black ${freeHintLeft > 0 && picked === null && !hint ? 'bg-sky-300 text-[#1F4A5A] active:scale-95' : 'bg-white/15 text-white/60'}`}
              >
                💡 免費提示 ×{freeHintLeft}
              </button>
            )}
            {activeCharId === 'momonga' && (
              <span className={`rounded-full px-2 py-0.5 font-black ${momongaDodgeLeft > 0 ? 'bg-pink-300 text-[#5C3443]' : 'bg-white/15 text-white/60'}`}>
                😈 耍賴機會 ×{momongaDodgeLeft}
              </span>
            )}
            {activeCharId !== 'hachiware' && activeCharId !== 'momonga' && (
              <span className="rounded-full bg-white/15 px-2 py-0.5 font-bold text-[#FFE8F0]">
                ✨ {activeChar.shortBadge}
              </span>
            )}
            {combo >= 1 && (
              <span className={`rounded px-1.5 py-0.5 font-bold ${tier.cls}`}>{isBoss ? `每擊 ${15 + 3 * combo}` : `×${combo}`}</span>
            )}
          </div>
        </div>
      </div>

      {/* question */}
      <div className="scroll-y flex-1 px-4 pb-44 pt-3">
        {q && phase === 'fight' && (
          <QuestionView key={qKey} q={q} picked={picked} eliminated={eliminated} hint={hint} autoSpeak={save.settings.autoSpeak} onAnswer={answer} />
        )}
      </div>

      {/* items */}
      {phase === 'fight' && picked === null && (
        <div className="absolute inset-x-0 bottom-0 z-20 border-t-2 border-white/10 bg-ink/95 px-2.5 pb-3 pt-2 safe-b">
          <div className="grid grid-cols-4 gap-2">
            {(Object.keys(ITEM_INFO) as ItemKey[]).map((k) => (
              <button
                key={k}
                onClick={() => useBattleItem(k)}
                disabled={save.items[k] <= 0}
                className={`btn-3d btn-ghost relative px-1 py-2 text-center text-[11px] leading-tight ${k === 'double' && doubleOn ? 'ring-2 ring-amber-300' : ''}`}
              >
                <div className="text-xl">{ITEM_INFO[k].icon}</div>
                <div className="truncate">{ITEM_INFO[k].name.replace('（大碗全加）', '')}</div>
                <span className="absolute -right-1 -top-1.5 rounded-full bg-[#FFE082] px-1.5 text-[10px] font-black text-[#5C4520] shadow">{save.items[k]}</span>
              </button>
            ))}
          </div>
          {doubleOn && <p className="mt-1 text-center text-xs font-black text-amber-300">🍮 巨無霸布丁雙倍傷害待命中！</p>}
        </div>
      )}

      {/* feedback drawer */}
      {phase === 'fight' && picked !== null && q && (() => {
        const vocabObj = q.wordId ? content.vocabById.get(q.wordId) : undefined
        const sentenceZh = q.sentenceZh || (q.kind === 'order' ? q.prompt : vocabObj?.exampleZh)
        const grammarParts = q.skill === 'grammar' && q.kind === 'choice' ? q.prompt.split(/_{2,}/) : null
        const showExplainBox = !(q.skill === 'vocab' && vocabObj)

        // Resolve the 3 wrong options to { word, zh, pos } for clickable TTS comparison
        // (strictly for on-the-spot comparison; never unlocks words or records mistakes)
        const distractorItems =
          q.kind === 'choice' && q.options
            ? q.options
                .filter((opt) => opt !== q.answer)
                .map((opt) => {
                  const mapped = q.optionWords?.[opt]
                  if (mapped) {
                    const fallbackPos =
                      mapped.pos ||
                      modePool.find((v) => v.word.toLowerCase() === mapped.word.toLowerCase())?.pos
                    return { word: mapped.word, zh: mapped.zh, pos: fallbackPos }
                  }
                  const byWord = modePool.find((v) => v.word.toLowerCase() === opt.trim().toLowerCase())
                  if (byWord) return { word: byWord.word, zh: byWord.zh, pos: byWord.pos }
                  const byZh = modePool.find((v) => v.zh.trim() === opt.trim())
                  if (byZh) return { word: byZh.word, zh: byZh.zh, pos: byZh.pos }
                  if (/^[A-Za-z][A-Za-z\s'-]*$/.test(opt.trim())) return { word: opt.trim(), zh: '', pos: undefined }
                  return null
                })
                .filter((x): x is { word: string; zh: string; pos: string | undefined } => x !== null)
            : []

        return (
          <div className="drawer-up absolute inset-x-0 bottom-0 z-30 flex max-h-[62dvh] flex-col rounded-t-3xl border-t-2 border-white/20 bg-panel px-4 pt-3 shadow-2xl safe-b">
            {/* Scrollable explanation & distractor comparison body */}
            <div className="scroll-y min-h-0 flex-1 pb-2">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className={`text-base font-black ${lastCorrect ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {lastCorrect ? (combo >= 3 ? `✨ 漂亮討伐！${combo} 連擊！` : '✨ 答對了！') : '💧 差一點點！別灰心再試試！'}
                </div>
                {(q.skill === 'grammar' || q.skill === 'vocab') && (
                  <SpeakBtns text={q.skill === 'vocab' ? vocabObj?.example || q.speak : fullSentence(q)} mini />
                )}
              </div>

              {!lastCorrect && (
                <p className="mb-1.5 text-xs font-bold text-ink2">
                  正確答案：<span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 font-black text-emerald-400">{q.answer}</span>
                </p>
              )}

              {q.skill === 'vocab' && vocabObj && (
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-sm">
                  <span className="font-black text-ink">{vocabObj.word}</span>
                  <PosPill pos={vocabObj.pos} />
                  <span className="font-bold text-ink2">{vocabObj.zh}</span>
                </div>
              )}

              {(q.skill === 'grammar' || (q.skill === 'vocab' && vocabObj)) && (
                <div className="mb-2 rounded-xl bg-amber-400/10 px-3 py-2 text-sm">
                  <p className="font-bold leading-snug text-ink">
                    {grammarParts && grammarParts.length > 1 ? (
                      <>
                        {grammarParts[0]}
                        <span className="mx-0.5 inline-block rounded-md bg-[#A5D6A7]/40 px-1.5 py-0.5 font-black text-emerald-400">
                          {q.answer}
                        </span>
                        {grammarParts.slice(1).join('')}
                      </>
                    ) : q.skill === 'vocab' && vocabObj ? (
                      vocabObj.example
                    ) : (
                      fullSentence(q)
                    )}
                  </p>
                  {sentenceZh && <p className="mt-0.5 text-xs font-bold text-ink2">{sentenceZh}</p>}
                </div>
              )}

              {showExplainBox && (
                <p className="mb-2 rounded-xl bg-amber-400/10 px-3 py-2 text-xs leading-relaxed text-ink">
                  💡 {q.explain}
                </p>
              )}

              {/* Compact clickable distractor audio comparison */}
              {distractorItems.length > 0 && (
                <div className="rounded-xl border border-white/15 bg-panel2/60 px-2.5 py-2">
                  <div className="mb-1.5 flex items-center gap-1 text-[11px] font-black text-ink2">
                    <Volume2 size={12} className="text-sky-300" />
                    <span>其他選項對照（點字聽發音）</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    {distractorItems.map((it) => (
                      <button
                        key={it.word}
                        type="button"
                        onClick={() => speak(it.word, 1.0, true)}
                        className="flex min-h-[40px] items-center justify-between gap-2 rounded-lg border border-white/15 bg-panel px-2.5 py-1.5 text-left transition active:scale-[0.98]"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          <span className="shrink-0 text-xs font-black text-ink">{it.word}</span>
                          {it.pos && <PosPill pos={it.pos} />}
                          {it.zh && <span className="truncate text-[11px] font-bold text-ink2">{it.zh}</span>}
                        </div>
                        <Volume2 size={13} className="shrink-0 text-sky-300" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Pinned bottom CTA — always visible on small mobile screens */}
            <div className="shrink-0 pt-2">
              <button onClick={() => { sfx.click(); onNext() }} className="btn-3d btn-butter w-full py-2.5 text-base">
                {hearts <= 0 && !lastCorrect ? '💧 前往結算…' : '繼續討伐 ▶'}
              </button>
            </div>
          </div>
        )
      })()}

      {gameOverModal && (
        <div className="fade-in absolute inset-0 z-[70] flex items-center justify-center bg-black/95 p-6">
          <div className="w-full rounded-2xl border border-rose-500/50 bg-panel p-5 text-center">
            <img src="/assets/characters/chiikawa_nervous.png" alt="吉伊含淚" className="mx-auto h-24 w-24 rounded-2xl border-2 border-white object-cover" />
            <h3 className="my-2 text-xl font-black text-rose-400">嗚哇…愛心用完了！</h3>
            <p className="mb-4 text-sm text-slate-300">花 50 報酬吃碗拉麵復活（回 2 顆愛心）繼續討伐？（你有 👝 {save.coins}）</p>
            <button disabled={save.coins < 50} onClick={revive} className="mb-2 w-full rounded-xl bg-emerald-500 py-3 font-bold text-black disabled:opacity-40">✨ 復活繼續討伐（50 👝）</button>
            <button onClick={() => { setGameOverModal(false); finish(false) }} className="w-full rounded-xl bg-white/10 py-3 font-bold">前往戰敗結算</button>
          </div>
        </div>
      )}

      {showQuit && (
        <div className="fade-in absolute inset-0 z-[70] flex items-center justify-center bg-black/95 p-6">
          <div className="w-full rounded-2xl bg-panel p-5 text-center">
            <p className="mb-4 font-bold">要暫時撤退嗎？（已獲得的報酬與單字手冊會保留）</p>
            <button onClick={() => setShowQuit(false)} className="mb-2 w-full rounded-xl bg-amber-400 py-3 font-bold text-black">繼續討伐</button>
            <button onClick={onExit} className="w-full rounded-xl bg-white/10 py-3 font-bold">離開</button>
          </div>
        </div>
      )}
      {revived > 0 && null}
      {dmgBonusCoins.current > 0 && null}
    </div>
  )
}

function PosPill({ pos }: { pos?: string }) {
  const label = formatPos(pos)
  if (!label) return null
  const key = (pos ?? '').trim().toLowerCase()
  const palette =
    key.startsWith('v')
      ? { bg: '#FFEBD9', text: '#8A4B1F', border: '#F0C7A4' }
      : key.startsWith('adj')
        ? { bg: '#EFE6FB', text: '#5B3B8C', border: '#D4BFEF' }
        : key.startsWith('adv')
          ? { bg: '#E2F4E6', text: '#2A6434', border: '#B3DFBC' }
          : key.startsWith('phr') || key.startsWith('prep') || key.startsWith('conj') || key.startsWith('pron')
            ? { bg: '#FDE7EF', text: '#9A3F61', border: '#F2BDD0' }
            : { bg: '#E4F1FA', text: '#2B5B7E', border: '#BBD9EE' }
  return (
    <span
      className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-black leading-none"
      style={{ backgroundColor: palette.bg, color: palette.text, borderColor: palette.border }}
    >
      {label}
    </span>
  )
}

function StarSvg({ earned }: { earned: boolean }) {
  return (
    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path
        d="M18 3.2L22.25 11.85L31.8 13.22L24.9 19.95L26.53 29.45L18 24.96L9.47 29.45L11.1 19.95L4.2 13.22L13.75 11.85L18 3.2Z"
        fill={earned ? '#FFD54F' : '#EFE3D2'}
        stroke={earned ? '#6B4E3D' : '#C8B49E'}
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {earned && (
        <path
          d="M14.2 13.8L16.5 9.2"
          stroke="#FFF8DC"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  )
}

function ResultView({
  won,
  stars,
  coins,
  maxCombo,
  dmg,
  correctCount,
  newWordsCount,
  wrongs,
  title,
  revenge,
  isReplay,
  bonusSummary,
  onRetry,
  onExit,
  onGoMistakes,
}: {
  won: boolean
  stars: number
  coins: number
  maxCombo: number
  dmg: number
  correctCount: number
  newWordsCount: number
  wrongs: Wrong[]
  title: string
  revenge: boolean
  isReplay?: boolean
  bonusSummary?: string | null
  onRetry: () => void
  onExit: () => void
  onGoMistakes?: () => void
}) {
  const [displayCoins, setDisplayCoins] = useState(0)
  const [stampedBump, setStampedBump] = useState(false)
  const [showWrongs, setShowWrongs] = useState(!won && wrongs.length > 0)

  // 5-step ceremonial sequence (~1.0 - 1.2s total, never blocks interaction)
  useEffect(() => {
    const timers: number[] = []
    if (won) {
      // Step 3: crisp chimes as each earned star pops (0.20s, 0.34s, 0.48s)
      for (let i = 0; i < stars; i++) {
        timers.push(window.setTimeout(() => sfx.starPop(i), 200 + i * 140))
      }
      // Step 5: pink stamp slam sound + tiny micro-bump at ~0.88s
      timers.push(
        window.setTimeout(() => {
          sfx.stamp()
          setStampedBump(true)
          timers.push(window.setTimeout(() => setStampedBump(false), 240))
        }, 880),
      )
    }

    // Step 4: smooth reward count-up (0.44s -> 0.84s)
    let raf = 0
    if (coins <= 0) {
      setDisplayCoins(0)
    } else {
      const startAt = performance.now() + 440
      const durationMs = 400
      const tick = (now: number) => {
        if (now < startAt) {
          raf = requestAnimationFrame(tick)
          return
        }
        const p = Math.min(1, (now - startAt) / durationMs)
        const eased = 1 - Math.pow(1 - p, 3)
        setDisplayCoins(Math.round(coins * eased))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }

    return () => {
      timers.forEach((t) => window.clearTimeout(t))
      cancelAnimationFrame(raf)
    }
  }, [won, stars, coins])

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-rpg">
      {won && <Celebrate />}

      {/* Top 30%: Bright Celebration Visual Area */}
      <div className="relative h-[30%] min-h-[168px] max-h-[232px] w-full shrink-0 overflow-hidden">
        {won ? (
          <>
            <img
              src="/assets/scenes/victory_celebration.png"
              alt="討伐成功慶祝"
              className="h-full w-full object-cover object-center"
            />
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-10"
              style={{ background: 'linear-gradient(180deg, rgba(255,249,238,0) 0%, rgba(255,249,238,0.65) 100%)' }}
            />
            <div className="safe-t absolute inset-x-0 top-0 flex flex-col items-center px-4 text-center">
              <h2 className="victory-title-stroke text-[28px] font-black leading-none tracking-wider">
                討伐成功！
              </h2>
              <span className="mt-1.5 rounded-full border border-[#6B4E3D]/55 bg-[#FFFDF7]/90 px-3.5 py-0.5 text-xs font-black text-[#5C4D44] shadow-sm">
                今天也努力完成工作了呢！
              </span>
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center bg-gradient-to-b from-[#FFE6EE] to-[#FFF9EE] px-5 text-center">
            <img
              src="/assets/characters/chiikawa_nervous.png"
              alt="吉伊擦眼淚"
              className="h-20 w-20 rounded-full border-2 border-[#6B4E3D] object-cover shadow-md"
            />
            <h2 className="mt-2 text-lg font-black text-[#9E3552]">沒關係…擦乾眼淚再來一次！</h2>
          </div>
        )}
      </div>

      {/* Middle ~60%: Single Unified Physical Paper「討伐報酬單」 */}
      <div className="scroll-y flex-1 px-4 pb-3 pt-2">
        <div className={`voucher-slide-in reward-voucher relative mx-auto max-w-md p-2 ${stampedBump ? 'voucher-bump' : ''}`}>
          {/* Inner dashed paper border */}
          <div className="relative rounded-[1.05rem] border-[1.5px] border-dashed border-[#D6BA9E] px-4 pb-3.5 pt-3">
            {/* 1. Header */}
            <div className="text-center">
              <div className="text-[10px] font-black tracking-[0.22em] text-[#9A7E6B]">勞動受理處</div>
              <h3 className="mt-0.5 text-[21px] font-black leading-tight tracking-wider text-[#4A3728]">
                {won ? '討伐報酬單' : '討伐回報單'}
              </h3>
              <p className="mt-0.5 truncate text-[11px] font-bold text-[#8C7A6B]">{title}</p>
              {isReplay && (
                <span className="mt-1 inline-block rounded-full border border-[#DFC086] bg-[#FFF4CC] px-2.5 py-0.5 text-[10px] font-black text-[#9A6619]">
                  重複討伐報酬 30%
                </span>
              )}
            </div>

            {/* 2. 3 Hand-drawn Flat SVG Golden Stars */}
            <div className="mt-2.5 flex items-center justify-center gap-3">
              {[1, 2, 3].map((i) => {
                const earned = won && i <= stars
                return (
                  <span
                    key={i}
                    className={earned ? 'star-pop inline-flex' : 'inline-flex opacity-65'}
                    style={earned ? { animationDelay: `${0.2 + (i - 1) * 0.14}s` } : undefined}
                  >
                    <StarSvg earned={earned} />
                  </span>
                )
              })}
            </div>

            {/* Dashed divider */}
            <div className="my-2.5 border-t border-dashed border-[#D6BA9E]" />

            {/* 3. Clean Left-Label / Right-Value Ledger List */}
            <div className="space-y-1.5 text-[13px]">
              <div className="flex items-baseline justify-between">
                <span className="font-bold text-[#8C7A6B]">討伐報酬</span>
                <span className="text-xl font-black tabular-nums text-[#B45E14]">
                  +{displayCoins} <span className="text-xs font-bold text-[#8C6D2E]">報酬</span>
                </span>
              </div>
              {bonusSummary && (
                <div className="rounded-lg bg-[#FFF4CC]/85 px-2.5 py-1 text-[11px] font-bold text-[#8C6D2E]">
                  {bonusSummary}
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#8C7A6B]">最大連擊</span>
                <span className="font-black text-[#4A3728]">{maxCombo} 連擊</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#8C7A6B]">總輸出傷害</span>
                <span className="font-black text-[#4A3728]">{dmg}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#8C7A6B]">答對題數</span>
                <span className="font-black text-[#4A3728]">{correctCount} 題</span>
              </div>
              {newWordsCount > 0 && (
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#8C7A6B]">新掌握單字</span>
                  <span className="font-black text-[#2F6834]">+{newWordsCount} 字</span>
                </div>
              )}
              {wrongs.length > 0 && (
                <div className="flex items-center justify-between pt-0.5">
                  <span className="font-bold text-[#B84A63]">本次錯題（{wrongs.length} 題）</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        sfx.click()
                        setShowWrongs((v) => !v)
                      }}
                      className="text-xs font-black text-[#B84A63] underline underline-offset-2"
                    >
                      {showWrongs ? '收合錯題' : '複習本次錯題'}
                    </button>
                    {onGoMistakes && (
                      <button
                        onClick={() => {
                          sfx.click()
                          onGoMistakes()
                        }}
                        className="rounded-full border border-[#6AAEC6] bg-[#E8F6FB] px-2 py-0.5 text-[10px] font-black text-[#265D72]"
                      >
                        特訓場 ▶
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Dashed divider */}
            <div className="my-2.5 border-t border-dashed border-[#D6BA9E]" />

            {/* 4. Bottom Footer: Left badge + issuer credit / Right pink double-ring stamp */}
            <div className="relative flex min-h-[54px] items-end justify-between">
              <div className="flex flex-col items-start gap-1.5 pr-20">
                {won && wrongs.length === 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#5D9460] bg-[#E4F4E5] px-2.5 py-0.5 text-[11px] font-black text-[#2F6834]">
                    ☆ 完美無傷討伐
                  </span>
                )}
                <span className="text-[10px] font-bold tracking-wider text-[#9A7E6B]">勞動盔甲人 核發</span>
              </div>

              {won && (
                <div
                  className="stamp-slam pointer-events-none absolute -bottom-1 right-0 flex h-[62px] w-[62px] items-center justify-center rounded-full border-[2.5px] border-[#DF6589] bg-[#FFF2F6]/92 text-[#D84A73] shadow-sm"
                  style={{ animationDelay: '0.86s' }}
                >
                  <div className="flex h-[50px] w-[50px] flex-col items-center justify-center rounded-full border border-dashed border-[#DF6589]/80 leading-tight">
                    <span className="text-[11px] font-black tracking-wider">討伐</span>
                    <span className="text-[11px] font-black tracking-wider">合格</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Expandable Wrong Answers Review List */}
        {wrongs.length > 0 && showWrongs && (
          <div className="mt-3 space-y-2">
            <h4 className="px-1 text-xs font-black text-rose-400">
              本局錯題詳解（{wrongs.length}）{revenge ? '' : '・已自動收錄至師父特訓場'}
            </h4>
            {wrongs.map((w, i) => (
              <WrongCard key={i} q={w.q} picked={w.picked} />
            ))}
          </div>
        )}
      </div>

      {/* Bottom ~10%: Unified Hand-drawn 3D Action Buttons (No system blue emojis) */}
      <div className="grid shrink-0 grid-cols-2 gap-2.5 border-t border-white/10 bg-ink px-4 pb-3 pt-2 safe-b">
        <button
          onClick={() => {
            sfx.click()
            onRetry()
          }}
          className="btn-3d btn-butter !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2.5 text-sm"
        >
          再討伐一次
        </button>
        <button
          onClick={() => {
            sfx.click()
            onExit()
          }}
          className="btn-3d btn-pink !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2.5 text-sm"
        >
          返回委託牆 ▶
        </button>
      </div>
    </div>
  )
}
