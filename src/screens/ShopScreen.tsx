import { useState } from 'react'
import { HelpCircle, Users } from 'lucide-react'
import { useGame, ITEM_INFO, WEAPON_INFO } from '../store/GameContext'
import type { ItemKey, WeaponId } from '../types'
import WeaponSvg from '../components/WeaponSvg'
import CompanionSelector from '../components/CompanionSelector'
import { TutorialModalGuide } from '../components/TutorialOverlay'
import { SCENE_GUIDES } from '../data/tutorialGuides'
import { setTutorialStatus, shouldAutoStartTutorial } from '../utils/tutorialStore'
import { sfx } from '../utils/sfx'

export default function ShopScreen() {
  const g = useGame()
  const [showPartners, setShowPartners] = useState(false)
  const [showGuide, setShowGuide] = useState(() => shouldAutoStartTutorial(g.profileId, 'shop'))
  const ownedWeapons = g.save.weapons ?? ['wood']
  const equipped = g.save.equippedWeapon ?? 'wood'

  return (
    <div className="scroll-y safe-t h-full bg-rpg px-3 pb-6">
      {/* 頂部鎧甲小攤販招牌 */}
      <div className="card-paper mb-4 overflow-hidden">
        <img src="/assets/scenes/armor_shop.png" alt="鎧甲小攤販" className="h-32 w-full bg-white object-cover" />
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <h2 className="text-lg font-black text-ink">鎧甲小攤販</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sfx.click()
                setShowPartners(true)
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[#6B4E3D]/60 bg-[#FFF8E9] px-2.5 py-1 text-[11px] font-black text-[#4A3728] active:scale-95"
            >
              <Users size={12} /> 夥伴招募
            </button>
            <button
              type="button"
              aria-label="小攤販玩法導覽"
              onClick={() => {
                sfx.click()
                setShowGuide(true)
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#6B4E3D]/60 bg-[#FFFDF6] text-[#5C4D44] active:scale-95"
            >
              <HelpCircle size={16} />
            </button>
            <span className="rounded-full bg-[#FFE082] px-3 py-1 text-xs font-black text-[#5C4520]">👝 {g.save.coins} 報酬</span>
          </div>
        </div>
      </div>

      {showGuide && (
        <TutorialModalGuide
          title={SCENE_GUIDES.shop.title}
          steps={SCENE_GUIDES.shop.steps}
          onComplete={() => {
            setTutorialStatus(g.profileId, 'shop', 'completed')
            setShowGuide(false)
          }}
          onSkip={() => {
            setTutorialStatus(g.profileId, 'shop', 'skipped')
            setShowGuide(false)
          }}
        />
      )}

      {/* 包包盔甲人的討伐裝備（兩欄商品櫥窗） */}
      <div className="card-paper mb-2.5 flex items-center gap-3 p-2.5">
        <span className="avatar-cream flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden p-1">
          <img src="/assets/characters/armor_pochette.png" alt="包包盔甲人" className="h-full w-full object-contain" />
        </span>
        <div>
          <h3 className="text-sm font-black text-ink">包包盔甲人的討伐裝備</h3>
          <p className="text-[11px] font-bold text-ink2">裝備不同討伐叉，戰鬥揮擊特效會同步升級</p>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-2.5">
        {(Object.keys(WEAPON_INFO) as WeaponId[]).map((w) => {
          const info = WEAPON_INFO[w]
          const owned = ownedWeapons.includes(w)
          const isEq = equipped === w
          const canBuy = g.save.coins >= info.price
          return (
            <div key={w} className={`card-paper flex flex-col items-center p-3 text-center ${isEq ? 'ring-2 ring-pink-400' : ''}`}>
              <div className="avatar-cream flex h-14 w-14 items-center justify-center p-1.5" style={{ boxShadow: `0 0 12px ${info.color}44` }}>
                <WeaponSvg id={w} size={42} />
              </div>
              <div className="mt-2 text-xs font-black text-ink">{info.name}</div>
              <p className="mt-1 flex-1 text-[10px] leading-snug text-ink2">{info.desc}</p>
              <div className="mt-2.5 w-full space-y-1">
                {owned ? (
                  <>
                    <div className="rounded-xl bg-emerald-500/15 py-1 text-[11px] font-black text-emerald-400">
                      {isEq ? '已擁有・裝備中 ✓' : '已擁有'}
                    </div>
                    {!isEq && (
                      <button onClick={() => g.equipWeapon(w)} className="w-full rounded-lg border border-white/15 bg-white/10 py-1 text-[10px] font-bold text-ink2 active:scale-95">
                        快捷裝備
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    onClick={() => g.buyWeapon(w)}
                    disabled={!canBuy}
                    className={canBuy ? 'btn-3d btn-butter w-full py-1.5 text-xs' : 'shop-locked-btn w-full rounded-xl border-2 py-1.5 text-xs font-bold'}
                  >
                    👝 {info.price.toLocaleString()}
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* 拉麵盔甲人＆獅薩的「郎」補給攤 */}
      <div className="card-paper mb-2.5 overflow-hidden">
        <img src="/assets/scenes/ramen_rou.png" alt="拉麵店郎" className="h-24 w-full object-cover" />
        <div className="flex items-center gap-2 p-2.5">
          <span className="avatar-cream flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden p-0.5">
            <img src="/assets/characters/armor_ramen.png" alt="拉麵盔甲人" className="h-full w-full object-contain" />
          </span>
          <span className="avatar-cream flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden p-0.5">
            <img src="/assets/characters/shisa.png" alt="獅薩" className="h-full w-full object-contain" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-ink">拉麵盔甲人＆獅薩的「郎」補給攤</h3>
            <p className="text-[11px] font-bold text-ink2">獅薩：「師父！蒜泥蔬菜雙倍嗎？馬上來！」</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {(Object.keys(ITEM_INFO) as ItemKey[]).map((k) => {
          const it = ITEM_INFO[k]
          const can = g.save.coins >= it.price
          return (
            <div key={k} className="card-paper flex flex-col items-center p-3 text-center">
              <div className="avatar-cream flex h-14 w-14 items-center justify-center text-3xl">{it.icon}</div>
              <div className="mt-2 text-xs font-black text-ink">{it.name}</div>
              <p className="mt-0.5 flex-1 text-[10px] leading-snug text-ink2">{it.desc}</p>
              <div className="mt-1 text-[11px] font-black text-amber-300">持有 ×{g.save.items[k]}</div>
              <button
                onClick={() => g.buyItem(k)}
                disabled={!can}
                className={can ? 'btn-3d btn-pink mt-2 w-full py-1.5 text-xs' : 'shop-locked-btn mt-2 w-full rounded-xl border-2 py-1.5 text-xs font-bold'}
              >
                👝 {it.price} 購買
              </button>
            </div>
          )
        })}
      </div>
      <p className="mt-4 text-center text-xs font-bold text-ink2">戰鬥中點擊底部補給列即可使用，討伐裝備穿戴後自動生效。</p>
      {showPartners && <CompanionSelector mode="shop" onClose={() => setShowPartners(false)} />}
    </div>
  )
}
