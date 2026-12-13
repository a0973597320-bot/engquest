import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { Chapter, ItemKey, Question, StageNo } from '../types'
import { useGame, ITEM_INFO, WEAPON_INFO } from '../store/GameContext'
import { getCharacter } from '../data/characters'
import { VTYPES, buildBossDeck, buildVocabQuestion, fullSentence, isCorrect, shuffle } from '../engine/questions'
import QuestionView from '../components/QuestionView'
import { Celebrate, ComboBadge, HachiwareCutIn, Hearts, HeroView, MonsterView, comboTier, getBossImage, type FxItem } from '../components/BattleFx'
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

export default function BattleScreen({ config, onExit, onRetry }: { config: BattleConfig; onExit: () => void; onRetry: () => void }) {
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
  const [coinsGained, setCoinsGained] = useState(0)
  const [wrongs, setWrongs] = useState<Wrong[]>([])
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

  const spawn = (kind: FxItem['kind'], text: string, crit = false) => {
    const id = ++fxId.current
    setItems((l) => [...l, { id, kind, text, crit }])
    window.setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), 1100)
  }
  const doShake = (cls: string, ms = 450) => {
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
        if (txt.startsWith('風獅爺')) return { img: '/assets/characters/shisa.png', name: '風獅爺' }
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
      sfx.heal()
      sayBubble(activeChar.quotes.passive, 2200)
      spawn('pop', '快誇我可愛ッ！重答！')
      return
    }

    setPicked(p)
    setLastCorrect(ok)
    if (ok) {
      const nc = combo + 1
      setCombo(nc)
      setMaxCombo((m) => Math.max(m, nc))
      setBroken(0)
      setWrongFlash(false)
      setHeroHurtKey(0)
      setHeroAtkKey((k) => k + 1)
      window.setTimeout(() => setHeroAtkKey(0), 540)
      const crit = nc >= 3
      const usagiPassiveCrit = activeCharId === 'usagi' && Math.random() < 0.25
      const isCritHit = crit || usagiPassiveCrit

      if (nc === 5) {
        triggerCutIn('🔥 幹勁全開!! 衝啊!!')
        sfx.playVoice('hachiware_cutin')
        sayBubble(activeChar.quotes.attack[0])
      } else if (activeCharId === 'usagi') {
        sfx.playVoice(isCritHit ? 'usagi_crit' : 'usagi_ok')
        sayBubble(usagiPassiveCrit ? activeChar.quotes.passive : activeChar.quotes.attack[nc % activeChar.quotes.attack.length])
      } else if (activeCharId === 'chiikawa') {
        sfx.playVoice('chiikawa_ok')
        if (nc % 2 === 1 || crit) sayBubble(activeChar.quotes.attack[nc % activeChar.quotes.attack.length])
      } else if (crit || nc === 1) {
        sayBubble(activeChar.quotes.attack[nc % activeChar.quotes.attack.length])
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

      if (q.wordId && !isBoss && !revenge) g.unlockWord(q.wordId)
      if (revenge) g.recordRevengeCorrect(q)
      const coinMult = revenge ? 2 : 1
      if (isBoss) {
        window.setTimeout(() => setMonHitVisual(false), 550)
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
        }, 280)
      }
    } else {
      setCombo(0)
      if (combo > 0) setBroken((b) => b + 1)
      // Chiikawa passive: 30% chance to dodge heart loss
      const chiikawaDodged = activeCharId === 'chiikawa' && Math.random() < 0.3
      if (chiikawaDodged) {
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
        window.setTimeout(() => setHeroHurtKey(0), 580)
        doShake('shake-x')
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
        setBonusSummary(`🦁 風獅爺「超級打工人」結算額外 +25%（+${extra} 報酬）！`)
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

  if (phase === 'result')
    return (
      <ResultView
        won={!!won} stars={stars} coins={coinsGained} maxCombo={maxCombo} dmg={totalDmg} wrongs={wrongs} title={title} revenge={config.type === 'revenge'}
        isReplay={isReplay}
        winQuote={won ? `${activeChar.name}：「${activeChar.quotes.win}」` : undefined}
        bonusSummary={bonusSummary}
        onRetry={onRetry} onExit={onExit}
      />
    )

  return (
    <div className={`relative flex h-full flex-col overflow-hidden ${isBoss ? 'bg-gradient-to-b from-[#2a0f1f] to-ink' : mode === 'noob' ? 'bg-rpg' : 'bg-rpg-toeic'} ${shake === 'shake-x' ? 'shake-x' : ''}`}>
      {hurt > 0 && <div key={'hv' + hurt} className="hurt-vignette" />}
      {rageFlash > 0 && <div key={'rf' + rageFlash} className="rage-flash" />}
      {blast > 0 && <div key={'bl' + blast} className="white-blast" />}
      {cutIn && <HachiwareCutIn key={cutIn.key} label={cutIn.label} />}
      {phase === 'outro' && <Celebrate />}

      {/* top bar */}
      <div className="flex items-center gap-2 px-3 pb-1 pt-3">
        <button className="rounded-full bg-white/10 p-2" onClick={() => setShowQuit(true)} aria-label="離開">
          <X size={18} />
        </button>
        <div className="min-w-0 flex-1 truncate text-sm font-bold text-slate-200">{title}</div>
        <Hearts hp={hearts} max={maxHearts} breaking={heartBreak} />
      </div>

      {/* arena with soft meadow/forest scene backdrop */}
      <div
        className={`card-paper relative mx-3 overflow-hidden ${shake === 'shake' ? 'shake' : ''} ${shake === 'rage-shake' ? 'rage-shake' : ''} ${raged ? 'rage-frame' : combo >= 10 ? 'frame-neon' : combo >= 5 ? 'frame-fire' : ''}`}
      >
        <img
          src={isBoss ? '/assets/scenes/forest.png' : '/assets/scenes/meadow.png'}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <ComboBadge combo={combo} broken={broken} />
        {isBoss ? (
          <div className="relative z-10 px-3 pt-2">
            <div className="flex items-center justify-between text-xs">
              <span className={`font-black ${raged ? 'text-rose-400' : 'text-ink'}`}>{raged ? '😡 ' : ''}{monsterLabel}</span>
              <span className="font-black text-ink2">{bossHp}/{bossMax} HP</span>
            </div>
            <div className="mt-1 h-3.5 overflow-hidden rounded-full border border-white/20 bg-slate-700">
              <div className={`h-full rounded-full transition-all duration-500 ${raged ? 'bg-gradient-to-r from-rose-600 to-orange-500' : 'bg-gradient-to-r from-[#A5D6A7] to-[#66BB6A]'}`} style={{ width: `${(bossHp / bossMax) * 100}%` }} />
            </div>
          </div>
        ) : (
          <div className="relative z-10 px-3 pt-2 text-right text-xs text-ink2">
            <span className="mr-2 font-black text-pink-200">{monsterLabel}</span>
            {config.type === 'revenge' ? `討伐 ${Math.min(idx + 1, total)} / ${total}` : `第 ${idx + 1} / ${total} 隻`}
            <div className="mt-1 flex justify-end gap-1">
              {Array.from({ length: total }, (_, i) => (
                <span key={i} className={`h-2 w-4 rounded-full ${i < idx ? 'bg-[#A5D6A7]' : i === idx ? 'bg-[#FFE082]' : 'bg-slate-700'}`} />
              ))}
            </div>
          </div>
        )}
        {rageMsg && <div className="absolute inset-x-3 top-14 z-30 rounded-lg bg-rose-700/90 p-2 text-center text-sm font-bold text-white fade-in">😡 {rageMsg}</div>}
        {phase !== 'intro' ? (
          <div className="flex items-end justify-between px-2 pb-1">
            <HeroView characterId={activeCharId} attackKey={heroAtkKey} hurtKey={heroHurtKey} nervous={isNervous} bubble={heroBubble} />
            <MonsterView
              emoji={monsterEmoji} bossImg={bossImgCurrent} boss={isBoss} dead={dead} hitVisual={monHitVisual} killKey={killKey} hitKey={hitKey} slashKey={slashKey} enterKey={enterKey} rage={raged} weapon={weapon} items={items}
            />
          </div>
        ) : (
          <div className="h-36" />
        )}
        <div className="flex items-center justify-between gap-1 bg-black/40 px-2 py-1 text-[10px]">
          <span className="truncate text-amber-200">
            {WEAPON_INFO[weapon].icon} {WEAPON_INFO[weapon].name}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            {activeCharId === 'hachiware' && (
              <button
                onClick={useHachiwareFreeHint}
                disabled={freeHintLeft <= 0 || picked !== null || !!hint}
                className={`rounded-full px-2 py-0.5 font-black ${freeHintLeft > 0 && picked === null && !hint ? 'bg-sky-400 text-black active:scale-95' : 'bg-white/10 text-slate-400'}`}
              >
                💡 免費提示 ×{freeHintLeft}
              </button>
            )}
            {activeCharId === 'momonga' && (
              <span className={`rounded-full px-2 py-0.5 font-black ${momongaDodgeLeft > 0 ? 'bg-pink-400 text-black' : 'bg-white/10 text-slate-400'}`}>
                😈 耍賴機會 ×{momongaDodgeLeft}
              </span>
            )}
            {activeCharId !== 'hachiware' && activeCharId !== 'momonga' && (
              <span className="rounded-full bg-white/10 px-2 py-0.5 font-bold text-pink-200">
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
      <div className="scroll-y flex-1 px-3 pb-44 pt-3">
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
        return (
          <div className="drawer-up absolute inset-x-0 bottom-0 z-30 max-h-[54%] overflow-y-auto rounded-t-3xl border-t-2 border-white/20 bg-panel px-4 pb-4 pt-3 shadow-2xl safe-b">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div className={`text-base font-black ${lastCorrect ? 'text-emerald-400' : 'text-rose-400'}`}>
                {lastCorrect ? (combo >= 3 ? `✨ 哇——！漂亮討伐！${combo} 連擊！` : '✨ 哇——！答對了！') : '💧 嗚呀…差一點點！別灰心再試試！'}
              </div>
              {(q.skill === 'grammar' || q.skill === 'vocab') && (
                <SpeakBtns text={q.skill === 'vocab' ? vocabObj?.example || q.speak : fullSentence(q)} mini />
              )}
            </div>

            {!lastCorrect && (
              <p className="mb-1.5 text-xs font-bold">
                正確答案：<span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 font-black text-emerald-400">{q.answer}</span>
              </p>
            )}

            {(q.skill === 'grammar' || (q.skill === 'vocab' && vocabObj)) && (
              <div className="mb-2 rounded-xl bg-white/5 px-3 py-2 text-sm">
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

            <p className="mb-2.5 rounded-xl bg-amber-400/10 px-3 py-2 text-xs leading-relaxed text-ink">
              💡 {q.explain}
            </p>

            <button onClick={() => { sfx.click(); onNext() }} className="btn-3d btn-butter sticky bottom-0 w-full py-2.5 text-base">
              {hearts <= 0 && !lastCorrect ? '💧 前往結算…' : '下一題 ▶'}
            </button>
          </div>
        )
      })()}

      {phase === 'intro' && intro.length > 0 && <StoryDialog lines={intro} tone={isBoss ? 'boss' : 'normal'} onDone={startFight} />}
      {phase === 'outro' && <StoryDialog lines={outro} onDone={() => setPhase('result')} />}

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

function ResultView({
  won, stars, coins, maxCombo, dmg, wrongs, title, revenge, isReplay, winQuote, bonusSummary, onRetry, onExit,
}: {
  won: boolean; stars: number; coins: number; maxCombo: number; dmg: number; wrongs: Wrong[]; title: string; revenge: boolean; isReplay?: boolean; winQuote?: string; bonusSummary?: string | null; onRetry: () => void; onExit: () => void
}) {
  return (
    <div className="relative flex h-full flex-col bg-rpg">
      {won && <Celebrate />}
      <div className="scroll-y flex-1 space-y-4 p-4">
        <div className="relative pt-2 text-center">
          {won ? (
            <img
              src="/assets/scenes/armor_counter.png"
              alt="勞動盔甲人發報酬"
              className="mx-auto mb-2 h-32 w-full rounded-2xl border-2 border-amber-300/60 object-cover shadow-lg"
            />
          ) : (
            <img
              src="/assets/characters/chiikawa_nervous.png"
              alt="吉伊擦眼淚"
              className="mx-auto mb-2 h-24 w-24 rounded-2xl border-2 border-white/80 object-cover shadow"
            />
          )}
          <h2 className={`mt-1 text-2xl font-black ${won ? 'text-amber-300' : 'text-rose-400'}`}>{won ? '討伐成功！領取報酬單' : '沒關係…擦乾眼淚拿好討伐棒再來！'}</h2>
          {won && (
            <div className="stamp-slam mx-auto mt-2 inline-block rounded-xl border-4 border-rose-500 bg-rose-500/15 px-4 py-1 text-lg font-black tracking-widest text-rose-500 shadow">
              討伐合格 💮
            </div>
          )}
          <p className="mt-2 text-sm text-slate-400">{title}</p>
          {isReplay && (
            <div className="mt-1.5 inline-block rounded-full border border-amber-300/50 bg-amber-400/15 px-3 py-0.5 text-[11px] font-black text-amber-200">
              🔁 重複討伐報酬 30%
            </div>
          )}
          {winQuote && <p className="mt-1 text-xs font-bold text-pink-200">{winQuote}</p>}
          {bonusSummary && (
            <div className="mt-2 rounded-xl border border-amber-300/50 bg-amber-400/15 px-3 py-1.5 text-xs font-black text-amber-200">
              {bonusSummary}
            </div>
          )}
          <div className="mt-2 text-4xl tracking-widest">{[1, 2, 3].map((i) => <span key={i} className={i <= stars ? '' : 'opacity-25 grayscale'}>⭐</span>)}</div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label="討伐報酬" value={`👝 ${coins}`} />
          <Stat label="最大 Combo" value={`🔥 ${maxCombo}`} />
          <Stat label="總輸出傷害" value={`⚔️ ${dmg}`} />
        </div>
        {wrongs.length === 0 ? (
          <div className="rounded-2xl border border-emerald-400/50 bg-emerald-500/15 p-4 text-center text-lg font-black text-emerald-300">🛡️ 完美無傷討伐！</div>
        ) : (
          <div className="space-y-2">
            <h3 className="font-bold text-rose-300">📕 本局錯題（{wrongs.length}）{revenge ? '' : '・已收錄至師父特訓場'}</h3>
            {wrongs.map((w, i) => <WrongCard key={i} q={w.q} picked={w.picked} />)}
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2.5 border-t-2 border-white/10 bg-ink p-3 safe-b">
        <button onClick={onRetry} className="btn-3d btn-butter py-3 text-sm">🔁 再打一次</button>
        <button onClick={onExit} className="btn-3d btn-ghost py-3 text-sm">🗺️ 返回委託板</button>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-panel2 p-2">
      <div className="text-lg font-black">{value}</div>
      <div className="text-[11px] text-slate-400">{label}</div>
    </div>
  )
}
