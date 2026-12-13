import { useGame, ITEM_INFO, WEAPON_INFO } from '../store/GameContext'
import type { ItemKey, WeaponId } from '../types'
import WeaponSvg from '../components/WeaponSvg'

export default function ShopScreen() {
  const g = useGame()
  const ownedWeapons = g.save.weapons ?? ['wood']
  const equipped = g.save.equippedWeapon ?? 'wood'

  return (
    <div className="scroll-y h-full bg-rpg p-3 pb-6">
      <div className="mb-3 overflow-hidden rounded-2xl border border-white/15 bg-panel2 shadow">
        <img src="/assets/scenes/armor_shop.png" alt="鎧甲小攤販" className="h-32 w-full bg-white object-cover" />
        <div className="flex items-center justify-between px-3 py-2">
          <h2 className="text-lg font-black text-amber-300">🛡️ 鎧甲小攤販</h2>
          <span className="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-black text-yellow-300">👝 {g.save.coins} 報酬</span>
        </div>
      </div>

      {/* 包包盔甲人的討伐裝備 */}
      <div className="mb-2 flex items-center gap-2.5">
        <img
          src="/assets/characters/armor_pochette.png"
          alt="包包盔甲人"
          className="h-12 w-12 shrink-0 rounded-full border-2 border-amber-300/60 bg-[#FFF9EE] object-contain p-1"
        />
        <div>
          <h3 className="font-black text-pink-200">👜 包包盔甲人的討伐裝備</h3>
          <p className="text-[11px] text-slate-400">裝備不同討伐叉，戰鬥揮擊特效會同步升級</p>
        </div>
      </div>

      <div className="mb-6 space-y-2.5">
        {(Object.keys(WEAPON_INFO) as WeaponId[]).map((w) => {
          const info = WEAPON_INFO[w]
          const owned = ownedWeapons.includes(w)
          const isEq = equipped === w
          const canBuy = g.save.coins >= info.price
          return (
            <div key={w} className={`flex items-center gap-3 rounded-2xl border p-3 ${isEq ? 'border-amber-300 bg-amber-400/10' : 'border-white/10 bg-panel2'}`}>
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-black/25" style={{ boxShadow: `0 0 12px ${info.color}44` }}>
                <WeaponSvg id={w} size={46} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <span>{info.name}</span>
                  {isEq && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-black">裝備中</span>}
                </div>
                <div className="text-xs text-slate-400">{info.desc}</div>
              </div>
              {isEq ? (
                <button disabled className="rounded-xl border border-amber-300/40 bg-white/10 px-3 py-2 text-xs font-bold text-amber-300">已裝備</button>
              ) : owned ? (
                <button onClick={() => g.equipWeapon(w)} className="rounded-xl bg-sky-400 px-4 py-2 text-sm font-black text-black active:scale-95">裝備</button>
              ) : (
                <button
                  onClick={() => g.buyWeapon(w)}
                  disabled={!canBuy}
                  className={
                    canBuy
                      ? 'rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-2 text-sm font-black text-black active:scale-95'
                      : 'shop-locked-btn rounded-xl border border-slate-400/50 bg-slate-700/80 px-3 py-2 text-sm font-bold text-slate-200'
                  }
                >
                  👝 {info.price}
                </button>
              )}
            </div>
          )
        })}
      </div>

      {/* 拉麵盔甲人＆風獅爺的「郎」補給攤 */}
      <div className="mb-2.5 overflow-hidden rounded-2xl border border-white/15 bg-panel2">
        <img src="/assets/scenes/ramen_rou.png" alt="拉麵店郎" className="h-24 w-full object-cover" />
        <div className="flex items-center gap-2 p-2.5">
          <img src="/assets/characters/armor_ramen.png" alt="拉麵盔甲人" className="h-11 w-11 shrink-0 rounded-full border border-amber-300/60 bg-[#FFF9EE] object-contain p-0.5" />
          <img src="/assets/characters/shisa.png" alt="風獅爺" className="h-11 w-11 shrink-0 rounded-full border border-amber-300/60 bg-[#FFF9EE] object-contain p-0.5" />
          <div className="min-w-0">
            <h3 className="text-sm font-black text-sky-200">🍜 拉麵盔甲人＆風獅爺的「郎」補給攤</h3>
            <p className="text-[11px] text-slate-400">風獅爺：「師父！蒜泥蔬菜雙倍嗎？馬上來！」</p>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {(Object.keys(ITEM_INFO) as ItemKey[]).map((k) => {
          const it = ITEM_INFO[k]
          const can = g.save.coins >= it.price
          return (
            <div key={k} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-panel2 p-3">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-black/25 text-3xl">{it.icon}</div>
              <div className="min-w-0 flex-1">
                <div className="font-bold">{it.name}</div>
                <div className="text-xs text-slate-400">{it.desc}</div>
                <div className="text-xs text-amber-300">持有 ×{g.save.items[k]}</div>
              </div>
              <button
                onClick={() => g.buyItem(k)}
                disabled={!can}
                className={
                  can
                    ? 'rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2 font-black text-black active:scale-95'
                    : 'shop-locked-btn rounded-xl border border-slate-400/50 bg-slate-700/80 px-4 py-2 font-bold text-slate-200'
                }
              >
                👝 {it.price}
              </button>
            </div>
          )
        })}
      </div>
      <p className="mt-4 text-center text-xs text-slate-400">戰鬥中點擊底部補給列即可使用，討伐裝備穿戴後自動生效。</p>
    </div>
  )
}
